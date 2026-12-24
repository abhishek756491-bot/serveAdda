import os
import django
from datetime import date, datetime, time, timedelta
from django.utils import timezone
from django.utils.text import slugify

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from django.apps import apps

app_models = {m.__name__.lower(): m for m in apps.get_app_config('serveAdda').get_models()}

def find_model(*keywords):
    for name, model in app_models.items():
        if any(k in name for k in keywords):
            return model
    return None

Tenant = find_model('tenant')
Category = find_model('category')
Service = find_model('service')
Slot = find_model('slot')

def valid_fields(model):
    return {f.name: f for f in model._meta.fields}

def build_kwargs(model, data):
    fields = valid_fields(model)
    out = {}
    for k, v in data.items():
        if k in fields and v is not None:
            out[k] = v
    return out

# 1. Ensure the default tenant used by the frontend exists.
tenant = None
if Tenant:
    tenant_fields = valid_fields(Tenant)
    if 'subdomain_slug' in tenant_fields:
        tenant = Tenant.objects.filter(subdomain_slug='cleanpro').first()

    if not tenant:
        Plan = find_model('plan')
        if Plan:
            plan_defaults = build_kwargs(Plan, {
                'monthly_price': 0,
                'max_services_limit': 5,
                'is_active': True,
            })
            plan, _ = Plan.objects.get_or_create(name='Free Trial', defaults=plan_defaults)
            tenant = Tenant.objects.create(**build_kwargs(Tenant, {
                'plan': plan,
                'agency_name': 'ServeAdda Demo Agency',
                'subdomain_slug': 'cleanpro',
                'city': 'Bhopal, Madhya Pradesh',
                'status': 'ACTIVE',
            }))

# Seed sample listings only for the configured active Host tenants. Each copy
# belongs to one Host, so bookings still route to exactly that Host.
catalog_tenant_slugs = [
    slug.strip()
    for slug in os.environ.get('DEMO_CATALOG_TENANT_SLUGS', 'clean,cleanxpro').split(',')
    if slug.strip()
]
catalog_tenants = []
if Tenant:
    for catalog_tenant_slug in catalog_tenant_slugs:
        host_tenant = Tenant.objects.filter(
            subdomain_slug=catalog_tenant_slug,
            status='ACTIVE',
            user__role='HOST',
            user__is_active=True,
        ).first()
        if host_tenant:
            catalog_tenants.append(host_tenant)
            print(f'Seeding demo services for active Host tenant: {catalog_tenant_slug}')
        else:
            print(f'No active Host found for DEMO_CATALOG_TENANT_SLUGS entry: {catalog_tenant_slug}')

# 2. 6 Categories + 12 Real Services
CATALOG = {
    'AC & Appliance': [
        ('Split AC Master Foam-Jet Servicing', 599, 60, 'Indoor unit deep jet wash • Outdoor condenser clean • Gas pressure check'),
        ('AC Gas Refill & Cooling Check', 1899, 90, 'Full refrigerant top-up • Leakage detection • 30-day cooling warranty'),
    ],
    'Home Cleaning': [
        ('Full Home Deep Bathroom & Kitchen Cleaning', 1499, 120, 'Stain & hard-water scaling removal • Floor scrubbing • Eco-safe chemicals'),
        ('Sofa & Carpet Dry Vacuum Shampooing', 699, 60, 'Deep dust extraction • Fabric-safe foam wash • Quick dry finish'),
    ],
    'Electricians': [
        ('Complete Switchboard & MCB Wiring Inspection', 299, 45, 'Fault finding & short-circuit fix • Load balancing • Certified electrician'),
        ('Ceiling Fan & Inverter Installation', 399, 45, 'Safe mounting • Wiring check • Post-install testing'),
    ],
    'Plumbers': [
        ('Tap, Mixer & Washbasin Leakage Repair', 249, 45, 'Washer & cartridge replacement • Pressure check • Zero-leak guarantee'),
        ('Overhead Water Tank Mechanized Cleaning', 899, 90, 'Sludge removal • High-pressure jet wash • Anti-bacterial sanitization'),
    ],
    'Carpentry': [
        ('Door Lock, Hinge & Drawer Channel Repair', 349, 45, 'Smooth alignment • Precision fitting • All hardware types supported'),
        ('Furniture Assembly & Wardrobe Repair', 549, 75, 'Bed, table & modular wardrobe repair by experienced carpenters'),
    ],
    'Pest Control': [
        ('Complete Kitchen Cockroach & Ant Control', 799, 60, 'Odorless gel & herbal spray • Safe for kids & pets • 90-day protection'),
        ('Full Home Termite & Bedbug Treatment', 1699, 120, 'Deep corner barrier treatment • Certified eco-safe chemicals'),
    ],
}

# Existing host tenants in a newly deployed database also need categories
# before they can publish services from HostDashboard.
for existing_tenant in Tenant.objects.all() if Tenant else []:
    for category_name in CATALOG:
        Category.objects.get_or_create(
            tenant=existing_tenant,
            name=category_name,
        )

slots_created = 0
for catalog_tenant in catalog_tenants:
    created_services = []
    for cat_name, srv_list in CATALOG.items():
        cat_fields = valid_fields(Category)
        name_key = 'name' if 'name' in cat_fields else 'title'
        lookup = {name_key: cat_name}
        if 'tenant' in cat_fields:
            lookup['tenant'] = catalog_tenant

        defaults = build_kwargs(Category, {
            'slug': slugify(cat_name),
            'description': f'Verified {cat_name} experts at your doorstep',
            'is_active': True,
        })
        cat_obj, _ = Category.objects.get_or_create(**lookup, defaults=defaults)

        srv_fields = valid_fields(Service)
        srv_name_key = 'name' if 'name' in srv_fields else 'title'

        for title, price, duration, desc in srv_list:
            service_lookup = {srv_name_key: title, 'tenant': catalog_tenant}
            service_defaults = build_kwargs(Service, {
                'category': cat_obj,
                'price': price,
                'base_price': price,
                'duration': duration,
                'duration_minutes': duration,
                'duration_mins': duration,
                'description': desc,
                'slug': slugify(title),
                'is_active': True,
            })
            service_obj, _ = Service.objects.get_or_create(**service_lookup, defaults=service_defaults)
            created_services.append(service_obj)

    # Create next five days of slots for this Host's tenant.
    if Slot:
        slot_fields = valid_fields(Slot)
        start_field = slot_fields.get('start_time')
        is_dt = start_field and start_field.get_internal_type() == 'DateTimeField'
        date_field = 'slot_date' if 'slot_date' in slot_fields else 'date'
        slot_hours = [(9, 10), (11, 12), (14, 15), (16, 17)]
        today = date.today()
        service_required = 'service' in slot_fields and not slot_fields['service'].null
        target_services = created_services if service_required else [None]

        for service_obj in target_services:
            for day_offset in range(5):
                slot_day = today + timedelta(days=day_offset)
                for start_hour, end_hour in slot_hours:
                    start_value = timezone.make_aware(
                        datetime.combine(slot_day, time(start_hour, 0))
                    ) if is_dt else time(start_hour, 0)
                    end_value = timezone.make_aware(
                        datetime.combine(slot_day, time(end_hour, 0))
                    ) if is_dt else time(end_hour, 0)
                    slot_lookup = build_kwargs(Slot, {
                        'tenant': catalog_tenant,
                        'service': service_obj,
                        date_field: slot_day,
                        'start_time': start_value,
                    })
                    slot_defaults = build_kwargs(Slot, {
                        'end_time': end_value,
                        'is_booked': False,
                        'is_available': True,
                    })
                    _, created = Slot.objects.get_or_create(**slot_lookup, defaults=slot_defaults)
                    if created:
                        slots_created += 1

print(f"DONE! Categories: {Category.objects.count()} | Services: {Service.objects.count()} | New Slots: {slots_created}")

# Render's free plan has no web shell. Create or refresh the platform admin
# during deployment only when these values are configured in the API service's
# environment; credentials are never stored in the repository or printed.
AdminUser = find_model('user')
admin_email = os.environ.get('SUPERADMIN_EMAIL', '').strip().lower()
admin_password = os.environ.get('SUPERADMIN_PASSWORD', '')
admin_name = os.environ.get('SUPERADMIN_NAME', 'ServeAdda Administrator').strip()

if admin_email and admin_password and AdminUser:
    existing_admin = AdminUser.objects.filter(email__iexact=admin_email).first()
    if existing_admin and not (
        str(getattr(existing_admin, 'role', '')).upper() == 'SUPER_ADMIN'
        or getattr(existing_admin, 'is_superuser', False)
    ):
        raise RuntimeError(
            'SUPERADMIN_EMAIL is already used by a non-admin account. '
            'Choose a different admin email in Render environment variables.'
        )

    if existing_admin:
        existing_admin.full_name = admin_name
        existing_admin.role = 'SUPER_ADMIN'
        existing_admin.is_staff = True
        existing_admin.is_superuser = True
        existing_admin.is_active = True
        existing_admin.set_password(admin_password)
        existing_admin.save(update_fields=[
            'full_name', 'role', 'is_staff', 'is_superuser', 'is_active', 'password'
        ])
        print(f'Configured Super Admin account: {admin_email}')
    else:
        AdminUser.objects.create_superuser(
            email=admin_email,
            full_name=admin_name,
            password=admin_password,
        )
        print(f'Created Super Admin account: {admin_email}')
