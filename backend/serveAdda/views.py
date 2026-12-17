from rest_framework import generics, viewsets,permissions
from rest_framework.permissions import AllowAny, IsAuthenticated
from django.contrib.auth import get_user_model
from .models import *
from django.db import transaction
from .serializers import (
    UserRegistrationSerializer, 
    CategorySerializer, 
    ServiceSerializer
)
from datetime import datetime, timedelta
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework import status
from .models import Category, Service, ServiceSlot
from .serializers import *

User = get_user_model()

# 1. User & Host Registration View
class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = (AllowAny,)
    serializer_class = UserRegistrationSerializer

# 2. Category CRUD ViewSet (Tenant Isolated)
class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        if hasattr(self.request, 'tenant') and self.request.tenant:
            return Category.objects.filter(tenant=self.request.tenant)
        return Category.objects.none()

    def perform_create(self, serializer):
        serializer.save(tenant=self.request.tenant)

# 3. Service CRUD ViewSet (Tenant Isolated)
class ServiceViewSet(viewsets.ModelViewSet):
    serializer_class = ServiceSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        if hasattr(self.request, 'tenant') and self.request.tenant:
            return Service.objects.filter(tenant=self.request.tenant)
        return Service.objects.none()

    def perform_create(self, serializer):
        serializer.save(tenant=self.request.tenant)

class ServiceSlotViewSet(viewsets.ModelViewSet):
    serializer_class = ServiceSlotSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        if hasattr(self.request, 'tenant') and self.request.tenant:
            return ServiceSlot.objects.filter(tenant=self.request.tenant)
        return ServiceSlot.objects.none()

    def perform_create(self, serializer):
        serializer.save(tenant=self.request.tenant)

    # Custom API: POST /api/v1/slots/generate/
    @action(detail=False, methods=['post'])
    def generate(self, request):
        if not hasattr(request, 'tenant') or not request.tenant:
            return Response({"error": "X-Tenant-ID header is required"}, status=status.HTTP_400_BAD_REQUEST)

        slot_date = request.data.get('slot_date')           # e.g. "2026-12-20"
        start_time_str = request.data.get('start_time')     # e.g. "09:00"
        end_time_str = request.data.get('end_time')         # e.g. "17:00"
        interval_mins = int(request.data.get('interval_mins', 60))

        try:
            current = datetime.strptime(f"{slot_date} {start_time_str}", "%Y-%m-%d %H:%M")
            end = datetime.strptime(f"{slot_date} {end_time_str}", "%Y-%m-%d %H:%M")
        except (ValueError, TypeError):
            return Response({"error": "Invalid date/time format. Use YYYY-MM-DD and HH:MM"}, status=status.HTTP_400_BAD_REQUEST)

        created_slots = []
        while current + timedelta(minutes=interval_mins) <= end:
            next_time = current + timedelta(minutes=interval_mins)
            slot, created = ServiceSlot.objects.get_or_create(
                tenant=request.tenant,
                slot_date=current.date(),
                start_time=current.time(),
                defaults={'end_time': next_time.time()}
            )
            if created:
                created_slots.append(slot)
            current = next_time

        return Response({
            "message": f"{len(created_slots)} slots generated successfully.",
            "slots": ServiceSlotSerializer(created_slots, many=True).data
        }, status=status.HTTP_201_CREATED)

class BookingViewSet(viewsets.ModelViewSet):
    serializer_class = BookingSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        if not hasattr(self.request, 'tenant') or not self.request.tenant:
            return Booking.objects.none()
        
        qs = Booking.objects.filter(tenant=self.request.tenant)
        # Customer ko sirf apni bookings dikhengi, Host ko agency ki saari
        if self.request.user.role == 'CUSTOMER':
            return qs.filter(customer=self.request.user)
        return qs

    def create(self, request, *args, **kwargs):
        if not hasattr(request, 'tenant') or not request.tenant:
            return Response({"error": "X-Tenant-ID header is required"}, status=status.HTTP_400_BAD_REQUEST)

        service_id = request.data.get('service')
        slot_id = request.data.get('slot')
        address = request.data.get('address')

        if not all([service_id, slot_id, address]):
            return Response({"error": "service, slot, and address are required"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            with transaction.atomic():
                # Concurrency Lock: Slot row ko database level par lock karein
                slot = ServiceSlot.objects.select_for_update().get(id=slot_id, tenant=request.tenant)
                
                if slot.is_booked:
                    return Response(
                        {"error": "This slot is already booked. Please choose another slot."},
                        status=status.HTTP_409_CONFLICT
                    )

                service = Service.objects.get(id=service_id, tenant=request.tenant, is_active=True)

                # Slot ko booked mark karein
                slot.is_booked = True
                slot.save()

                # Booking create karein
                booking = Booking.objects.create(
                    tenant=request.tenant,
                    customer=request.user,
                    service=service,
                    slot=slot,
                    total_amount=service.base_price,
                    address=address,
                    status='PENDING'
                )

                return Response(BookingSerializer(booking).data, status=status.HTTP_201_CREATED)

        except ServiceSlot.DoesNotExist:
            return Response({"error": "Invalid Slot ID"}, status=status.HTTP_404_NOT_FOUND)
        except Service.DoesNotExist:
            return Response({"error": "Invalid Service ID"}, status=status.HTTP_404_NOT_FOUND)

# Custom API: PATCH /api/v1/bookings/<id>/status/
    @action(detail=True, methods=['patch'], url_path='status')
    def update_status(self, request, pk=None):
        booking = self.get_object()
        new_status = request.data.get('status')

        ALLOWED_TRANSITIONS = {
            'PENDING': ['CONFIRMED', 'CANCELLED'],
            'CONFIRMED': ['IN_PROGRESS', 'CANCELLED'],
            'IN_PROGRESS': ['COMPLETED', 'CANCELLED'],
            'COMPLETED': [],
            'CANCELLED': [],
        }

        if new_status not in ALLOWED_TRANSITIONS.get(booking.status, []):
            return Response(
                {"error": f"Cannot change status from {booking.status} to {new_status}."},
                status=status.HTTP_400_BAD_REQUEST
            )

        with transaction.atomic():
            booking.status = new_status
            booking.save()

            # Agar booking cancel hui, toh slot wapas available kar dein
            if new_status == 'CANCELLED':
                booking.slot.is_booked = False
                booking.slot.save()

        return Response(BookingSerializer(booking).data, status=status.HTTP_200_OK)
    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        updated_fields = []

        new_status = request.data.get('status')
        if new_status:
            field = instance._meta.get_field('status')
            valid_choice = None
            if field.choices:
                for val, _ in field.choices:
                    if str(val).lower().replace('-', '_') == str(new_status).lower().replace('-', '_'):
                        valid_choice = val
                        break
            else:
                valid_choice = new_status

            if valid_choice:
                instance.status = valid_choice
                updated_fields.append('status')

        model_field_names = {f.name for f in instance._meta.fields}
        if 'is_paid' in model_field_names and 'is_paid' in request.data:
            instance.is_paid = bool(request.data.get('is_paid'))
            updated_fields.append('is_paid')

        if 'payment_status' in model_field_names and request.data.get('payment_status'):
            instance.payment_status = request.data.get('payment_status')
            updated_fields.append('payment_status')

        if updated_fields:
            instance.save(update_fields=updated_fields)
            serializer = self.get_serializer(instance)
            return Response(serializer.data)

        return super().partial_update(request, *args, **kwargs)
    
class PaymentViewSet(viewsets.ModelViewSet):
    serializer_class = PaymentSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        if hasattr(self.request, 'tenant') and self.request.tenant:
            return Payment.objects.filter(tenant=self.request.tenant)
        return Payment.objects.none()

    def create(self, request, *args, **kwargs):
        booking_id = request.data.get('booking')
        payment_method = request.data.get('payment_method', 'UPI')
        transaction_id = request.data.get('transaction_id')

        if not all([booking_id, transaction_id]):
            return Response({"error": "booking and transaction_id are required"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            booking = Booking.objects.get(id=booking_id, tenant=request.tenant)
        except Booking.DoesNotExist:
            return Response({"error": "Invalid Booking ID"}, status=status.HTTP_404_NOT_FOUND)

        if hasattr(booking, 'payment'):
            return Response({"error": "Payment already exists for this booking."}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            payment = Payment.objects.create(
                tenant=request.tenant,
                booking=booking,
                amount=booking.total_amount,
                payment_method=payment_method,
                transaction_id=transaction_id,
                status='SUCCESS'
            )
            # Payment success hote hi PENDING booking ko CONFIRMED kar dein
            if booking.status == 'PENDING':
                booking.status = 'CONFIRMED'
                booking.save()

        return Response(PaymentSerializer(payment).data, status=status.HTTP_201_CREATED)


class ReviewViewSet(viewsets.ModelViewSet):
    serializer_class = ReviewSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        if hasattr(self.request, 'tenant') and self.request.tenant:
            return Review.objects.filter(tenant=self.request.tenant)
        return Review.objects.none()

    def create(self, request, *args, **kwargs):
        booking_id = request.data.get('booking')
        rating = request.data.get('rating')
        comment = request.data.get('comment', '')

        try:
            booking = Booking.objects.get(id=booking_id, tenant=request.tenant)
        except Booking.DoesNotExist:
            return Response({"error": "Invalid Booking ID"}, status=status.HTTP_404_NOT_FOUND)

        if booking.status != 'COMPLETED':
            return Response({"error": "You can only review a COMPLETED booking."}, status=status.HTTP_400_BAD_REQUEST)

        if hasattr(booking, 'review'):
            return Response({"error": "Review already submitted for this booking."}, status=status.HTTP_400_BAD_REQUEST)

        serializer = self.get_serializer(data={'booking': booking.id, 'rating': rating, 'comment': comment})
        serializer.is_valid(raise_exception=True)
        serializer.save(tenant=request.tenant, customer=request.user)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView

class CustomTokenSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        data['role'] = self.user.role
        return data

class CustomLoginView(TokenObtainPairView):
    serializer_class = CustomTokenSerializer

class SubscriptionPlanViewSet(viewsets.ModelViewSet):
    queryset = SubscriptionPlan.objects.all()
    serializer_class = SubscriptionPlanSerializer
    permission_classes = [permissions.IsAuthenticated]

class TenantViewSet(viewsets.ModelViewSet):
    queryset = Tenant.objects.all()
    serializer_class = TenantSerializer
    permission_classes = [permissions.IsAuthenticated]


# registeration
from django.apps import apps
from django.utils.text import slugify
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

def _get_model(keyword):
    for m in apps.get_app_config('serveAdda').get_models():
        if keyword in m.__name__.lower():
            return m
    return None

@api_view(['POST'])
@permission_classes([AllowAny])
def register_customer(request):
    UserModel = _get_model('user')
    TenantModel = _get_model('tenant')

    email = (request.data.get('email') or '').strip().lower()
    password = request.data.get('password') or ''
    full_name = (request.data.get('full_name') or '').strip()
    phone = (request.data.get('phone') or '').strip()
    tenant_slug = (request.data.get('tenant_slug') or 'cleanpro').strip().lower()

    if not email or not password:
        return Response({'detail': 'Email aur password dono zaroori hain.'}, status=status.HTTP_400_BAD_REQUEST)

    if UserModel.objects.filter(email=email).exists():
        return Response({'detail': 'Yeh email pehle se registered hai. Direct login karein.'}, status=status.HTTP_400_BAD_REQUEST)

    user_fields = {f.name for f in UserModel._meta.fields}
    kwargs = {'email': email, 'is_active': True}

    if 'username' in user_fields:
        base_uname = slugify(full_name) or email.split('@')[0]
        uname = base_uname
        counter = 1
        while UserModel.objects.filter(username=uname).exists():
            uname = f"{base_uname}{counter}"
            counter += 1
        kwargs['username'] = uname

    if 'role' in user_fields:
        kwargs['role'] = 'CUSTOMER'
    if 'first_name' in user_fields and full_name:
        kwargs['first_name'] = full_name.split()[0]
    if 'last_name' in user_fields and len(full_name.split()) > 1:
        kwargs['last_name'] = ' '.join(full_name.split()[1:])
    if 'phone' in user_fields and phone:
        kwargs['phone'] = phone
    if 'tenant' in user_fields and TenantModel:
        tenant = TenantModel.objects.filter(slug=tenant_slug).first() or TenantModel.objects.first()
        if tenant:
            kwargs['tenant'] = tenant

    user = UserModel(**kwargs)
    user.set_password(password)
    user.save()

    return Response(
        {'message': 'Customer account ban gaya! Ab login karein.', 'email': email, 'role': 'CUSTOMER'},
        status=status.HTTP_201_CREATED,
    )


@api_view(['POST'])
@permission_classes([AllowAny])
def register_host(request):
    UserModel = _get_model('user')
    TenantModel = _get_model('tenant')

    agency_name = (request.data.get('agency_name') or '').strip()
    tenant_slug = slugify(request.data.get('tenant_slug') or agency_name)
    city = (request.data.get('city') or 'Muzaffarpur, Bihar').strip()
    owner_name = (request.data.get('owner_name') or agency_name).strip()
    email = (request.data.get('email') or '').strip().lower()
    password = request.data.get('password') or ''
    phone = (request.data.get('phone') or '').strip()
    plan = (request.data.get('plan') or 'PRO').strip()

    if not agency_name or not tenant_slug or not email or not password:
        return Response({'detail': 'Agency name, slug, email aur password sab zaroori hain.'}, status=status.HTTP_400_BAD_REQUEST)

    if UserModel.objects.filter(email=email).exists():
        return Response({'detail': 'Yeh email pehle se registered hai.'}, status=status.HTTP_400_BAD_REQUEST)

    tenant = None
    if TenantModel:
        t_fields = {f.name for f in TenantModel._meta.fields}
        if 'slug' in t_fields and TenantModel.objects.filter(slug=tenant_slug).exists():
            return Response({'detail': f'Tenant slug "{tenant_slug}" pehle se taken hai. Koi aur slug chunein.'}, status=status.HTTP_400_BAD_REQUEST)

        t_kwargs = {}
        if 'name' in t_fields:
            t_kwargs['name'] = agency_name
        elif 'business_name' in t_fields:
            t_kwargs['business_name'] = agency_name
        if 'slug' in t_fields:
            t_kwargs['slug'] = tenant_slug
        if 'city' in t_fields:
            t_kwargs['city'] = city
        if 'subscription_plan' in t_fields:
            t_kwargs['subscription_plan'] = plan
        if 'status' in t_fields:
            t_kwargs['status'] = 'PENDING'
        if 'is_active' in t_fields:
            t_kwargs['is_active'] = True

        tenant = TenantModel.objects.create(**t_kwargs)

    user_fields = {f.name for f in UserModel._meta.fields}
    u_kwargs = {'email': email, 'is_active': True}

    if 'username' in user_fields:
        base_uname = slugify(owner_name) or email.split('@')[0]
        uname = base_uname
        counter = 1
        while UserModel.objects.filter(username=uname).exists():
            uname = f"{base_uname}{counter}"
            counter += 1
        u_kwargs['username'] = uname

    if 'role' in user_fields:
        u_kwargs['role'] = 'HOST'
    if 'first_name' in user_fields and owner_name:
        u_kwargs['first_name'] = owner_name.split()[0]
    if 'phone' in user_fields and phone:
        u_kwargs['phone'] = phone
    if 'tenant' in user_fields and tenant:
        u_kwargs['tenant'] = tenant

    user = UserModel(**u_kwargs)
    user.set_password(password)
    user.save()

    return Response(
        {
            'message': f'Agency "{agency_name}" register ho gayi! Ab slug "{tenant_slug}" aur email se login karein.',
            'tenant_slug': tenant_slug,
            'email': email,
            'role': 'HOST',
        },
        status=status.HTTP_201_CREATED,
    )