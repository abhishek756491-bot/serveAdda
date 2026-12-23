from datetime import date, timedelta

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from .models import Booking, Category, Service, ServiceSlot, SubscriptionPlan, Tenant


User = get_user_model()


class HostCustomerFlowTests(APITestCase):
    def setUp(self):
        self.plan = SubscriptionPlan.objects.create(
            name='Free Trial', monthly_price=0, max_services_limit=5
        )
        self.tenant = Tenant.objects.create(
            plan=self.plan,
            agency_name='Flow Test Agency',
            subdomain_slug='flowtest',
            city='Bhopal, MP',
            status='ACTIVE',
        )
        self.category = Category.objects.create(tenant=self.tenant, name='Home Cleaning')
        self.host = User.objects.create_user(
            email='host@example.test', full_name='Test Host', password='safe-test-pass',
            role='HOST', phone='9000000001', tenant=self.tenant,
        )
        self.customer = User.objects.create_user(
            email='customer@example.test', full_name='Test Customer', password='safe-test-pass',
            role='CUSTOMER', phone='9000000002', tenant=self.tenant,
        )

    def client_for(self, user):
        client = APIClient()
        client.force_authenticate(user=user)
        client.credentials(HTTP_X_TENANT_ID=self.tenant.subdomain_slug)
        return client

    def test_host_can_publish_service_and_customer_can_book_then_host_confirm(self):
        host_client = self.client_for(self.host)
        customer_client = self.client_for(self.customer)

        service_response = host_client.post('/api/v1/services/', {
            'title': 'Bathroom Deep Cleaning',
            'description': 'Test service',
            'base_price': '799.00',
            'duration_mins': 60,
            'category': self.category.id,
            'is_active': True,
        }, format='json')
        self.assertEqual(service_response.status_code, status.HTTP_201_CREATED, service_response.data)

        slot_response = host_client.post('/api/v1/slots/', {
            'slot_date': (date.today() + timedelta(days=1)).isoformat(),
            'start_time': '10:00:00',
            'end_time': '11:00:00',
            'is_booked': False,
        }, format='json')
        self.assertEqual(slot_response.status_code, status.HTTP_201_CREATED, slot_response.data)

        catalog_response = customer_client.get('/api/v1/services/')
        self.assertEqual(catalog_response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(catalog_response.data), 1)

        booking_response = customer_client.post('/api/v1/bookings/', {
            'service': service_response.data['id'],
            'slot': slot_response.data['id'],
            'address': 'Test address, Bhopal',
        }, format='json')
        self.assertEqual(booking_response.status_code, status.HTTP_201_CREATED, booking_response.data)
        self.assertEqual(booking_response.data['status'], 'PENDING')

        confirm_response = host_client.patch(
            f"/api/v1/bookings/{booking_response.data['id']}/",
            {'status': 'CONFIRMED'},
            format='json',
        )
        self.assertEqual(confirm_response.status_code, status.HTTP_200_OK, confirm_response.data)
        self.assertEqual(confirm_response.data['status'], 'CONFIRMED')

        customer_bookings = customer_client.get('/api/v1/bookings/')
        self.assertEqual(customer_bookings.status_code, status.HTTP_200_OK)
        self.assertEqual(customer_bookings.data[0]['status'], 'CONFIRMED')

    def test_public_host_registration_creates_categories_for_the_host(self):
        client = APIClient()
        response = client.post('/api/v1/register/host/', {
            'agency_name': 'New Test Agency',
            'tenant_slug': 'newtestagency',
            'city': 'Bhopal, MP',
            'owner_name': 'New Host',
            'phone': '9000000003',
            'email': 'new-host@example.test',
            'password': 'safe-test-pass',
        }, format='json')

        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        tenant = Tenant.objects.get(subdomain_slug='newtestagency')
        self.assertEqual(Category.objects.filter(tenant=tenant).count(), 6)

    def test_tenant_header_keeps_catalogs_isolated(self):
        Service.objects.create(
            tenant=self.tenant,
            category=self.category,
            title='Tenant-only service',
            description='Test service',
            base_price='500.00',
            duration_mins=60,
        )
        other_tenant = Tenant.objects.create(
            plan=self.plan,
            agency_name='Another Agency',
            subdomain_slug='anotheragency',
            city='Indore, MP',
            status='ACTIVE',
        )
        other_host = User.objects.create_user(
            email='isolated-host@example.test', full_name='Isolated Host', password='safe-test-pass',
            role='HOST', phone='9000000005', tenant=other_tenant,
        )
        other_client = APIClient()
        other_client.force_authenticate(user=other_host)
        other_client.credentials(HTTP_X_TENANT_ID=other_tenant.subdomain_slug)
        response = other_client.get('/api/v1/services/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data, [])

    def test_customer_registration_does_not_require_an_agency_slug(self):
        default_tenant = Tenant.objects.create(
            plan=self.plan,
            agency_name='Default Agency',
            subdomain_slug='cleanpro',
            city='Bhopal, MP',
            status='ACTIVE',
        )
        response = APIClient().post('/api/v1/register/customer/', {
            'full_name': 'New Customer',
            'email': 'new-customer@example.test',
            'password': 'safe-test-pass',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        self.assertEqual(response.data['tenant_slug'], default_tenant.subdomain_slug)
        self.assertEqual(User.objects.get(email='new-customer@example.test').tenant, default_tenant)

    def test_customer_order_is_routed_to_the_service_tenant_not_the_customer_default(self):
        host_tenant = Tenant.objects.create(
            plan=self.plan,
            agency_name='Host Service Agency',
            subdomain_slug='hostserviceagency',
            city='Bhopal, MP',
            status='ACTIVE',
        )
        category = Category.objects.create(tenant=host_tenant, name='AC Service')
        service = Service.objects.create(
            tenant=host_tenant,
            category=category,
            title='AC Repair',
            description='Repair and service',
            base_price='800.00',
            duration_mins=60,
        )
        slot = ServiceSlot.objects.create(
            tenant=host_tenant,
            slot_date=date.today() + timedelta(days=1),
            start_time='10:00:00',
            end_time='11:00:00',
        )

        customer_client = self.client_for(self.customer)  # carries the customer's different default tenant
        catalog = customer_client.get('/api/v1/services/')
        self.assertEqual(catalog.status_code, status.HTTP_200_OK)
        self.assertEqual(catalog.data[0]['tenant_slug'], host_tenant.subdomain_slug)

        order = customer_client.post('/api/v1/bookings/', {
            'service': service.id,
            'slot': slot.id,
            'address': 'Test address, Bhopal',
        }, format='json')
        self.assertEqual(order.status_code, status.HTTP_201_CREATED, order.data)
        self.assertEqual(order.data['tenant'], host_tenant.id)

        # Simulate a booking created before service-tenant routing was fixed.
        Booking.objects.filter(id=order.data['id']).update(tenant=self.tenant)

        host = User.objects.create_user(
            email='other-host@example.test', full_name='Other Host', password='safe-test-pass',
            role='HOST', phone='9000000004', tenant=host_tenant,
        )
        host_client = APIClient()
        host_client.force_authenticate(user=host)
        host_client.credentials(HTTP_X_TENANT_ID=host_tenant.subdomain_slug)
        host_orders = host_client.get('/api/v1/bookings/')
        self.assertEqual(host_orders.status_code, status.HTTP_200_OK)
        self.assertEqual([booking['id'] for booking in host_orders.data], [order.data['id']])
        confirmation = host_client.patch(
            f"/api/v1/bookings/{order.data['id']}/",
            {'status': 'CONFIRMED'},
            format='json',
        )
        self.assertEqual(confirmation.status_code, status.HTTP_200_OK, confirmation.data)
        self.assertEqual(Booking.objects.get(id=order.data['id']).tenant, host_tenant)
