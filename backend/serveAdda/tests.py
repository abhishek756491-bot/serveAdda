from datetime import date, timedelta

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from .models import Category, Service, ServiceSlot, SubscriptionPlan, Tenant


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
        other_client = APIClient()
        other_client.credentials(HTTP_X_TENANT_ID=other_tenant.subdomain_slug)
        response = other_client.get('/api/v1/services/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data, [])

    def test_public_agency_list_only_includes_active_agencies_with_services(self):
        Service.objects.create(
            tenant=self.tenant,
            category=self.category,
            title='Bookable service',
            description='Test service',
            base_price='500.00',
            duration_mins=60,
        )
        response = APIClient().get('/api/v1/agencies/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data, [{
            'agency_name': self.tenant.agency_name,
            'city': self.tenant.city,
            'tenant_slug': self.tenant.subdomain_slug,
        }])

    def test_customer_registration_requires_a_selected_bookable_agency(self):
        response = APIClient().post('/api/v1/register/customer/', {
            'full_name': 'New Customer',
            'email': 'new-customer@example.test',
            'password': 'safe-test-pass',
            'tenant_slug': 'unknown-agency',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

        Service.objects.create(
            tenant=self.tenant,
            category=self.category,
            title='Bookable service',
            description='Test service',
            base_price='500.00',
            duration_mins=60,
        )
        response = APIClient().post('/api/v1/register/customer/', {
            'full_name': 'New Customer',
            'email': 'new-customer@example.test',
            'password': 'safe-test-pass',
            'tenant_slug': self.tenant.subdomain_slug,
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        self.assertEqual(User.objects.get(email='new-customer@example.test').tenant, self.tenant)
