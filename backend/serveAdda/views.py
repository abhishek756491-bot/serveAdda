from datetime import datetime, timedelta
from decimal import Decimal

from django.apps import apps
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils.text import slugify
from rest_framework import generics, permissions, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import *
from .serializers import *

User = get_user_model()


# ==================== HELPER UTILITIES ====================

def _find_model(exact_name, fallback_contains=None, exclude=None):
    app_models = list(apps.get_app_config('serveAdda').get_models())
    for m in app_models:
        if m.__name__.lower() == exact_name.lower():
            return m
    if fallback_contains:
        for m in app_models:
            n = m.__name__.lower()
            if fallback_contains.lower() in n and (not exclude or exclude.lower() not in n):
                return m
    return None


def _filter_by_requested_city(queryset, request):
    requested_city = str(request.query_params.get('city') or '').strip()
    city_name = requested_city.split(',', 1)[0].strip()
    if not city_name:
        return queryset
    return queryset.filter(tenant__city__icontains=city_name)


def _is_super_admin(user):
    if not user or not user.is_authenticated:
        return False
    role = str(getattr(user, 'role', '') or '').upper()
    return bool(
        getattr(user, 'is_superuser', False)
        or getattr(user, 'is_staff', False)
        or role in ('SUPER_ADMIN', 'ADMIN')
    )


def _is_host_or_admin(user):
    if not user or not user.is_authenticated:
        return False
    role = str(getattr(user, 'role', '') or '').upper()
    return _is_super_admin(user) or role == 'HOST'


def _to_float(*vals):
    for v in vals:
        try:
            num = float(v)
            if num > 0:
                return num
        except (TypeError, ValueError):
            continue
    return 0.0


def _iso(val):
    if not val:
        return ''
    return val.isoformat() if hasattr(val, 'isoformat') else str(val)


def _get_user_display_name(u):
    if not u:
        return ''
    return (
        getattr(u, 'full_name', '')
        or f"{getattr(u, 'first_name', '')} {getattr(u, 'last_name', '')}".strip()
        or getattr(u, 'username', '')
        or getattr(u, 'email', '')
    )


def _get_plan_model():
    TenantModel = _find_model('Tenant', 'tenant')
    if TenantModel:
        try:
            return TenantModel._meta.get_field('plan').remote_field.model
        except Exception:
            pass
    return _find_model('SubscriptionPlan', 'plan')


def _extract_plan_info(plan_obj):
    price_defaults = {'FREE': 0.0, 'STARTER': 499.0, 'PRO': 999.0}
    if not plan_obj:
        return 'FREE', 'Free Trial', 0.0

    raw_label = ''
    for attr in ('name', 'plan_name', 'title', 'tier'):
        if hasattr(plan_obj, attr) and getattr(plan_obj, attr):
            raw_label = str(getattr(plan_obj, attr))
            break
    if not raw_label:
        raw_label = str(plan_obj)

    upper = raw_label.upper()
    if 'PRO' in upper or 'ENTERPRISE' in upper:
        code = 'PRO'
    elif 'STARTER' in upper or 'BASIC' in upper or 'GROWTH' in upper:
        code = 'STARTER'
    else:
        code = 'FREE'

    plan_price = None
    for attr in ('price', 'monthly_price', 'amount', 'cost'):
        if hasattr(plan_obj, attr) and getattr(plan_obj, attr) is not None:
            try:
                plan_price = float(getattr(plan_obj, attr))
                break
            except (TypeError, ValueError):
                pass
    if plan_price is None:
        plan_price = price_defaults.get(code, 0.0)

    return code, raw_label, plan_price


def _get_or_create_plan(plan_code='FREE'):
    PlanModel = _get_plan_model()
    if not PlanModel:
        return None

    target = (plan_code or 'FREE').strip().upper()
    if target not in ('FREE', 'STARTER', 'PRO'):
        target = 'FREE'

    for p in PlanModel.objects.all():
        code, _, _ = _extract_plan_info(p)
        if code == target:
            return p

    meta = {
        'FREE': {'label': 'Free Trial', 'price': 0, 'limit': 5, 'days': 14},
        'STARTER': {'label': 'Starter Agency', 'price': 499, 'limit': 20, 'days': 30},
        'PRO': {'label': 'Pro Enterprise', 'price': 999, 'limit': 50, 'days': 30},
    }[target]

    kwargs = {}
    for f in PlanModel._meta.fields:
        if f.primary_key or getattr(f, 'auto_now', False) or getattr(f, 'auto_now_add', False):
            continue
        fname = f.name.lower()
        ftype = f.get_internal_type()

        if fname in ('name', 'plan_name', 'title', 'tier'):
            kwargs[f.name] = target if getattr(f, 'choices', None) else meta['label']
        elif 'slug' in fname:
            kwargs[f.name] = target.lower()
        elif any(k in fname for k in ('price', 'cost', 'amount', 'fee')):
            kwargs[f.name] = meta['price']
        elif any(k in fname for k in ('limit', 'max_service', 'service_limit', 'max_listing', 'quota')):
            kwargs[f.name] = meta['limit']
        elif any(k in fname for k in ('day', 'duration', 'validity')):
            kwargs[f.name] = meta['days']
        elif 'desc' in fname or 'feature' in fname:
            kwargs[f.name] = f'{meta["label"]} SaaS Plan'
        elif ftype == 'BooleanField':
            kwargs[f.name] = True
        elif not f.null and not f.has_default():
            if ftype in ('CharField', 'TextField'):
                kwargs[f.name] = meta['label']
            elif 'Integer' in ftype or ftype in ('DecimalField', 'FloatField'):
                kwargs[f.name] = meta['price']

    try:
        return PlanModel.objects.create(**kwargs)
    except Exception:
        return PlanModel.objects.first()


# ==================== AUTH VIEWS ====================

class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = (AllowAny,)
    serializer_class = UserRegistrationSerializer


class CustomTokenSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        role = str(getattr(self.user, 'role', '') or ('SUPER_ADMIN' if self.user.is_superuser else 'CUSTOMER')).upper()
        tenant = getattr(self.user, 'tenant', None)
        data['role'] = role
        data['email'] = getattr(self.user, 'email', '')
        data['full_name'] = _get_user_display_name(self.user)
        data['tenant_slug'] = getattr(tenant, 'subdomain_slug', '') if tenant else ''
        return data


class CustomLoginView(TokenObtainPairView):
    serializer_class = CustomTokenSerializer

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.user

        if str(getattr(user, 'role', '')).upper() == 'HOST' and getattr(user, 'tenant', None):
            if str(getattr(user.tenant, 'status', '')).upper() == 'BLOCKED':
                return Response(
                    {'detail': 'Your agency account has been blocked by the Super Admin. Please contact support.'},
                    status=status.HTTP_403_FORBIDDEN,
                )

        return Response(serializer.validated_data, status=status.HTTP_200_OK)


# ==================== TENANT-ISOLATED VIEWSETS ====================

DEFAULT_HOST_CATEGORIES = (
    'AC & Appliance',
    'Home Cleaning',
    'Electricians',
    'Plumbers',
    'Carpentry',
    'Pest Control',
)


class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer

    def get_permissions(self):
        permission = AllowAny if self.action in ('list', 'retrieve') else IsAuthenticated
        return [permission()]

    def get_queryset(self):
        if self.action in ('list', 'retrieve') and (
            not self.request.user.is_authenticated
            or str(getattr(self.request.user, 'role', '')).upper() == 'CUSTOMER'
        ):
            queryset = Category.objects.filter(
                tenant__status='ACTIVE',
                tenant__user__role='HOST',
                tenant__user__is_active=True,
                service__is_active=True,
            ).distinct()
            return _filter_by_requested_city(queryset, self.request).distinct()
        if hasattr(self.request, 'tenant') and self.request.tenant:
            if (
                self.action == 'list'
                and str(getattr(self.request.user, 'role', '')).upper() == 'HOST'
                and getattr(self.request.user, 'tenant_id', None) == self.request.tenant.id
            ):
                # Repair agencies created before host registration seeded categories.
                for category_name in DEFAULT_HOST_CATEGORIES:
                    Category.objects.get_or_create(tenant=self.request.tenant, name=category_name)
            return Category.objects.filter(tenant=self.request.tenant)
        return Category.objects.none()

    def perform_create(self, serializer):
        serializer.save(tenant=self.request.tenant)


class ServiceViewSet(viewsets.ModelViewSet):
    serializer_class = ServiceSerializer

    def get_permissions(self):
        permission = AllowAny if self.action in ('list', 'retrieve') else IsAuthenticated
        return [permission()]

    def get_queryset(self):
        if self.action in ('list', 'retrieve') and (
            not self.request.user.is_authenticated
            or str(getattr(self.request.user, 'role', '')).upper() == 'CUSTOMER'
        ):
            queryset = Service.objects.filter(
                is_active=True,
                tenant__status='ACTIVE',
                tenant__user__role='HOST',
                tenant__user__is_active=True,
            ).select_related('tenant', 'category').distinct()
            return _filter_by_requested_city(queryset, self.request).distinct()
        if hasattr(self.request, 'tenant') and self.request.tenant:
            return Service.objects.filter(tenant=self.request.tenant)
        return Service.objects.none()

    def perform_create(self, serializer):
        serializer.save(tenant=self.request.tenant)


class ServiceSlotViewSet(viewsets.ModelViewSet):
    serializer_class = ServiceSlotSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        if str(getattr(self.request.user, 'role', '')).upper() == 'CUSTOMER':
            queryset = ServiceSlot.objects.filter(
                tenant__status='ACTIVE',
                tenant__user__role='HOST',
                tenant__user__is_active=True,
            ).distinct()
            return _filter_by_requested_city(queryset, self.request).distinct()
        if hasattr(self.request, 'tenant') and self.request.tenant:
            return ServiceSlot.objects.filter(tenant=self.request.tenant)
        return ServiceSlot.objects.none()

    def perform_create(self, serializer):
        serializer.save(tenant=self.request.tenant)

    def partial_update(self, request, *args, **kwargs):
        if not _is_host_or_admin(request.user):
            return Response({'detail': 'Only Host or Super Admin can modify slots.'}, status=status.HTTP_403_FORBIDDEN)
        instance = self.get_object()
        has_active_booking = Booking.objects.filter(slot=instance).exclude(status__in=['CANCELLED', 'REJECTED']).exists()
        if has_active_booking:
            return Response({'detail': 'Cannot modify a slot with an active booking.'}, status=status.HTTP_400_BAD_REQUEST)
        return super().partial_update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        if not _is_host_or_admin(request.user):
            return Response({'detail': 'Only Host or Super Admin can delete slots.'}, status=status.HTTP_403_FORBIDDEN)
        instance = self.get_object()
        has_active_booking = Booking.objects.filter(slot=instance).exclude(status__in=['CANCELLED', 'REJECTED']).exists()
        if has_active_booking:
            return Response({'detail': 'Cannot delete a slot with an active booking.'}, status=status.HTTP_400_BAD_REQUEST)
        return super().destroy(request, *args, **kwargs)

    @action(detail=False, methods=['post'])
    def generate(self, request):
        if not hasattr(request, 'tenant') or not request.tenant:
            return Response({"error": "X-Tenant-ID header is required"}, status=status.HTTP_400_BAD_REQUEST)

        slot_date = request.data.get('slot_date')
        start_time_str = request.data.get('start_time')
        end_time_str = request.data.get('end_time')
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
        if str(getattr(self.request.user, 'role', '')).upper() == 'CUSTOMER':
            return Booking.objects.filter(customer=self.request.user).select_related(
                'tenant', 'customer', 'service', 'service__category', 'slot'
            )
        if not hasattr(self.request, 'tenant') or not self.request.tenant:
            return Booking.objects.none()

        qs = Booking.objects.filter(
            Q(tenant=self.request.tenant) | Q(service__tenant=self.request.tenant)
        ).select_related('tenant', 'customer', 'service', 'service__category', 'slot').distinct()
        if str(getattr(self.request.user, 'role', '')).upper() == 'CUSTOMER':
            return qs.filter(customer=self.request.user)
        return qs

    def create(self, request, *args, **kwargs):
        is_customer = str(getattr(request.user, 'role', '')).upper() == 'CUSTOMER'
        if not is_customer and (not hasattr(request, 'tenant') or not request.tenant):
            return Response({"error": "X-Tenant-ID header is required"}, status=status.HTTP_400_BAD_REQUEST)

        service_id = request.data.get('service')
        slot_id = request.data.get('slot')
        address = request.data.get('address')

        if not all([service_id, slot_id, address]):
            return Response({"error": "service, slot, and address are required"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            with transaction.atomic():
                service = Service.objects.select_related('tenant').get(
                    id=service_id,
                    is_active=True,
                    **({
                        'tenant__status': 'ACTIVE',
                        'tenant__user__role': 'HOST',
                        'tenant__user__is_active': True,
                    } if is_customer else {'tenant': request.tenant}),
                )
                slot = ServiceSlot.objects.select_for_update().get(id=slot_id, tenant=service.tenant)
                if slot.is_booked:
                    return Response(
                        {"error": "This slot is already booked. Please choose another slot."},
                        status=status.HTTP_409_CONFLICT
                    )

                slot.is_booked = True
                slot.save(update_fields=['is_booked'])

                booking = Booking.objects.create(
                    tenant=service.tenant,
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

    @action(detail=True, methods=['patch'], url_path='status')
    def update_status(self, request, pk=None):
        if (
            str(getattr(request.user, 'role', '')).upper() != 'HOST'
            or not request.tenant
            or getattr(request.user, 'tenant_id', None) != request.tenant.id
        ):
            return Response({'detail': 'Only the assigned host can update booking progress.'}, status=status.HTTP_403_FORBIDDEN)
        booking = self.get_object()
        new_status = str(request.data.get('status') or '').upper().replace('-', '_')

        ALLOWED_TRANSITIONS = {
            'PENDING': {'CONFIRMED', 'CANCELLED'},
            'CONFIRMED': {'IN_PROGRESS', 'CANCELLED'},
            'IN_PROGRESS': {'COMPLETED', 'CANCELLED'},
        }

        current_status = str(booking.status).upper().replace('-', '_')
        if new_status not in ALLOWED_TRANSITIONS.get(current_status, set()):
            return Response(
                {"error": f"Cannot change status from {booking.status} to {new_status}."},
                status=status.HTTP_400_BAD_REQUEST
            )

        with transaction.atomic():
            booking.status = new_status
            booking.save(update_fields=['status'])

            if new_status == 'CANCELLED' and booking.slot:
                booking.slot.is_booked = False
                booking.slot.save(update_fields=['is_booked'])

        return Response(BookingSerializer(booking).data, status=status.HTTP_200_OK)

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        if str(getattr(request.user, 'role', '')).upper() != 'HOST':
            return Response({'detail': 'Only the assigned host can update booking progress.'}, status=status.HTTP_403_FORBIDDEN)
        if not request.tenant or getattr(request.user, 'tenant_id', None) != request.tenant.id:
            return Response({'detail': 'You can only update bookings for your own agency.'}, status=status.HTTP_403_FORBIDDEN)

        if (
            instance.service_id
            and instance.service.tenant_id == request.tenant.id
            and instance.tenant_id != request.tenant.id
        ):
            # Repair older orders that were saved under the customer's default tenant.
            instance.tenant = request.tenant
            instance.save(update_fields=['tenant'])

        if set(request.data.keys()) != {'status'}:
            return Response({'detail': 'Hosts may update only the booking status.'}, status=status.HTTP_400_BAD_REQUEST)

        new_status = str(request.data.get('status') or '').upper().replace('-', '_')
        current_status = str(instance.status).upper().replace('-', '_')
        allowed_transitions = {
            'PENDING': {'CONFIRMED', 'CANCELLED'},
            'CONFIRMED': {'IN_PROGRESS', 'CANCELLED'},
            'IN_PROGRESS': {'COMPLETED', 'CANCELLED'},
        }
        if new_status not in allowed_transitions.get(current_status, set()):
            return Response(
                {'detail': f'Cannot change booking from {instance.status} to {new_status or "(empty)"}.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        instance.tenant = request.tenant
        instance.status = new_status
        instance.save(update_fields=['tenant', 'status', 'updated_at'])
        if new_status == 'CANCELLED' and instance.slot:
            instance.slot.is_booked = False
            instance.slot.save(update_fields=['is_booked'])
        return Response(self.get_serializer(instance).data)


class PaymentViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = PaymentSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        if str(getattr(self.request.user, 'role', '')).upper() == 'CUSTOMER':
            return Payment.objects.filter(booking__customer=self.request.user).select_related('tenant', 'booking')
        if hasattr(self.request, 'tenant') and self.request.tenant:
            return Payment.objects.filter(tenant=self.request.tenant)
        return Payment.objects.none()

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_booking_payment_order(request):
    if str(getattr(request.user, 'role', '')).upper() != 'CUSTOMER':
        return Response({'detail': 'Only the customer can pay for this booking.'}, status=status.HTTP_403_FORBIDDEN)

    try:
        booking = Booking.objects.select_related('tenant').get(
            id=request.data.get('booking'), customer=request.user
        )
    except (Booking.DoesNotExist, TypeError, ValueError):
        return Response({'detail': 'Booking not found.'}, status=status.HTTP_404_NOT_FOUND)

    if booking.status != 'COMPLETED':
        return Response({'detail': 'Payment is available after the host marks the work completed.'}, status=status.HTTP_400_BAD_REQUEST)

    if Payment.objects.filter(booking=booking, status='SUCCESS').exists():
        return Response({'detail': 'This booking has already been paid.'}, status=status.HTTP_400_BAD_REQUEST)

    key_id = getattr(settings, 'RAZORPAY_KEY_ID', '')
    key_secret = getattr(settings, 'RAZORPAY_KEY_SECRET', '')
    if not key_id or not key_secret or razorpay is None:
        return Response({'detail': 'Razorpay is not configured on the server.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

    amount = (Decimal(str(booking.total_amount or 0)) * Decimal('1.18')).quantize(Decimal('0.01'))
    try:
        client = razorpay.Client(auth=(key_id, key_secret))
        order = client.order.create({
            'amount': int(amount * 100),
            'currency': 'INR',
            'receipt': f'serveadda_{booking.id}_{secrets.token_hex(4)}',
            'notes': {'booking_id': str(booking.id), 'tenant_slug': booking.tenant.subdomain_slug},
        })
    except Exception:
        return Response({'detail': 'Razorpay could not create a payment order. Please try again.'}, status=status.HTTP_502_BAD_GATEWAY)

    payment, _ = Payment.objects.update_or_create(
        booking=booking,
        defaults={
            'tenant': booking.tenant,
            'amount': amount,
            'payment_method': 'RAZORPAY',
            'razorpay_order_id': order['id'],
            'razorpay_signature': '',
            'transaction_id': f"pending_{booking.id}_{secrets.token_hex(8)}",
            'status': 'PENDING',
            'paid_at': None,
        },
    )
    return Response({
        'key_id': key_id,
        'order_id': order['id'],
        'amount': order['amount'],
        'currency': order['currency'],
        'payment_id': payment.id,
    }, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def verify_booking_payment(request):
    if str(getattr(request.user, 'role', '')).upper() != 'CUSTOMER':
        return Response({'detail': 'Only the customer can verify this payment.'}, status=status.HTTP_403_FORBIDDEN)

    order_id = str(request.data.get('razorpay_order_id') or '').strip()
    payment_id = str(request.data.get('razorpay_payment_id') or '').strip()
    signature = str(request.data.get('razorpay_signature') or '').strip()
    if not order_id or not payment_id or not signature:
        return Response({'detail': 'Razorpay order, payment, and signature are required.'}, status=status.HTTP_400_BAD_REQUEST)

    payment = Payment.objects.select_related('booking', 'tenant').filter(
        booking__customer=request.user,
        razorpay_order_id=order_id,
        status='PENDING',
    ).first()
    if not payment:
        return Response({'detail': 'Pending payment order not found.'}, status=status.HTTP_404_NOT_FOUND)

    key_secret = getattr(settings, 'RAZORPAY_KEY_SECRET', '')
    expected_signature = hmac.new(
        key_secret.encode('utf-8'),
        f'{order_id}|{payment_id}'.encode('utf-8'),
        hashlib.sha256,
    ).hexdigest()
    if not key_secret or not hmac.compare_digest(expected_signature, signature):
        return Response({'detail': 'Razorpay signature verification failed.'}, status=status.HTTP_400_BAD_REQUEST)

    payment.transaction_id = payment_id
    payment.razorpay_signature = signature
    payment.status = 'SUCCESS'
    payment.paid_at = timezone.now()
    payment.save(update_fields=['transaction_id', 'razorpay_signature', 'status', 'paid_at'])
    return Response(PaymentSerializer(payment).data, status=status.HTTP_200_OK)


class ReviewViewSet(viewsets.ModelViewSet):
    serializer_class = ReviewSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        if str(getattr(self.request.user, 'role', '')).upper() == 'CUSTOMER':
            return Review.objects.filter(customer=self.request.user).select_related('tenant', 'booking')
        if hasattr(self.request, 'tenant') and self.request.tenant:
            return Review.objects.filter(tenant=self.request.tenant)
        return Review.objects.none()

    def create(self, request, *args, **kwargs):
        if str(getattr(request.user, 'role', '')).upper() != 'CUSTOMER':
            return Response({'detail': 'Only customers can submit service reviews.'}, status=status.HTTP_403_FORBIDDEN)
        booking_id = request.data.get('booking')
        rating = request.data.get('rating')
        comment = request.data.get('comment', '')

        try:
            booking_filters = {'id': booking_id}
            if str(getattr(request.user, 'role', '')).upper() == 'CUSTOMER':
                booking_filters['customer'] = request.user
            else:
                booking_filters['tenant'] = request.tenant
            booking = Booking.objects.get(**booking_filters)
        except Booking.DoesNotExist:
            return Response({"error": "Invalid Booking ID"}, status=status.HTTP_404_NOT_FOUND)

        if booking.status != 'COMPLETED':
            return Response({"error": "You can only review a COMPLETED booking."}, status=status.HTTP_400_BAD_REQUEST)
        if not Payment.objects.filter(booking=booking, status='SUCCESS').exists():
            return Response({'detail': 'Please complete payment before rating this service.'}, status=status.HTTP_400_BAD_REQUEST)

        if hasattr(booking, 'review'):
            return Response({"error": "Review already submitted for this booking."}, status=status.HTTP_400_BAD_REQUEST)

        serializer = self.get_serializer(data={'booking': booking.id, 'rating': rating, 'comment': comment})
        serializer.is_valid(raise_exception=True)
        serializer.save(tenant=booking.tenant, customer=request.user)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class SubscriptionPlanViewSet(viewsets.ModelViewSet):
    queryset = SubscriptionPlan.objects.all()
    serializer_class = SubscriptionPlanSerializer
    permission_classes = [permissions.IsAuthenticated]


class TenantViewSet(viewsets.ModelViewSet):
    queryset = Tenant.objects.all()
    serializer_class = TenantSerializer
    permission_classes = [permissions.IsAuthenticated]


# ==================== PUBLIC REGISTRATION APIS ====================

@api_view(['POST'])
@permission_classes([AllowAny])
def register_customer(request):
    UserModel = get_user_model()
    TenantModel = _find_model('Tenant', 'tenant')

    email = (request.data.get('email') or '').strip().lower()
    password = request.data.get('password') or ''
    full_name = (request.data.get('full_name') or '').strip()
    phone = (request.data.get('phone') or '').strip()
    tenant_slug = (request.data.get('tenant_slug') or 'cleanpro').strip().lower()

    if not email or not password:
        return Response({'detail': 'Email and password are required.'}, status=status.HTTP_400_BAD_REQUEST)

    tenant = None
    if TenantModel:
        tenant = TenantModel.objects.filter(subdomain_slug__iexact=tenant_slug).first()
        if not tenant:
            tenant = TenantModel.objects.filter(status='ACTIVE').order_by('id').first()

    if UserModel.objects.filter(email=email).exists():
        return Response({'detail': 'This email is already registered. Please sign in.'}, status=status.HTTP_400_BAD_REQUEST)

    user_fields = {f.name for f in UserModel._meta.fields}
    kwargs = {'email': email, 'is_active': True}

    if 'full_name' in user_fields:
        kwargs['full_name'] = full_name or email.split('@')[0]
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
    if 'tenant' in user_fields:
        kwargs['tenant'] = tenant

    user = UserModel(**kwargs)
    user.set_password(password)
    user.save()

    return Response(
        {
            'message': 'Customer account created! Please sign in.',
            'email': email,
            'role': 'CUSTOMER',
            'tenant_slug': getattr(tenant, 'subdomain_slug', ''),
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(['POST'])
@permission_classes([AllowAny])
def register_host(request):
    UserModel = get_user_model()
    TenantModel = _find_model('Tenant', 'tenant')

    agency_name = (request.data.get('agency_name') or '').strip()
    subdomain_slug = slugify(request.data.get('tenant_slug') or request.data.get('subdomain_slug') or agency_name)
    city = (request.data.get('city') or 'Muzaffarpur, Bihar').strip()
    owner_name = (request.data.get('owner_name') or agency_name).strip()
    email = (request.data.get('email') or '').strip().lower()
    password = request.data.get('password') or ''
    phone = (request.data.get('phone') or '').strip()

    # If Super Admin is onboarding directly, activate immediately and honor chosen plan
    is_admin_created = _is_super_admin(request.user)
    plan_code = (request.data.get('plan') or 'FREE').strip().upper() if is_admin_created else 'FREE'

    if not agency_name or not subdomain_slug or not email or not password:
        return Response({'detail': 'Agency name, subdomain slug, email, and password are required.'}, status=status.HTTP_400_BAD_REQUEST)

    if UserModel.objects.filter(email=email).exists():
        return Response({'detail': 'This email is already registered.'}, status=status.HTTP_400_BAD_REQUEST)

    if TenantModel.objects.filter(agency_name__iexact=agency_name).exists():
        return Response({'detail': f'Agency name "{agency_name}" is already registered.'}, status=status.HTTP_400_BAD_REQUEST)

    if TenantModel.objects.filter(subdomain_slug__iexact=subdomain_slug).exists():
        return Response({'detail': f'Subdomain slug "{subdomain_slug}" is already taken.'}, status=status.HTTP_400_BAD_REQUEST)

    plan_obj = _get_or_create_plan(plan_code)
    if not plan_obj:
        return Response({'detail': 'No SubscriptionPlan found in database.'}, status=status.HTTP_400_BAD_REQUEST)

    with transaction.atomic():
        tenant = TenantModel.objects.create(
            plan=plan_obj,
            agency_name=agency_name,
            subdomain_slug=subdomain_slug,
            city=city,
            status='ACTIVE' if is_admin_created else 'PENDING',
        )

        # Give each new host a usable category list so the service form works
        # immediately after registration, without relying on demo seed data.
        for category_name in (
            'AC & Appliance',
            'Home Cleaning',
            'Electricians',
            'Plumbers',
            'Carpentry',
            'Pest Control',
        ):
            Category.objects.get_or_create(tenant=tenant, name=category_name)

        user_fields = {f.name for f in UserModel._meta.fields}
        u_kwargs = {'email': email, 'is_active': True}

        if 'full_name' in user_fields:
            u_kwargs['full_name'] = owner_name or agency_name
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
        if 'tenant' in user_fields:
            u_kwargs['tenant'] = tenant

        user = UserModel(**u_kwargs)
        user.set_password(password)
        user.save()

    return Response(
        {
            'message': f'Agency "{agency_name}" registered! Sign in using slug "{subdomain_slug}".',
            'tenant_slug': subdomain_slug,
            'email': email,
            'role': 'HOST',
            'status': tenant.status,
        },
        status=status.HTTP_201_CREATED,
    )


import hashlib
import hmac
import math
import secrets
from io import BytesIO

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.core.mail import send_mail
from django.http import HttpResponse
from django.utils import timezone

try:
    import razorpay
except ImportError:
    razorpay = None

SAAS_PLAN_CATALOG = {
    'FREE': {'name': 'Free Trial', 'price': Decimal('0.00'), 'limit': 5, 'days': 14},
    'STARTER': {'name': 'Starter Agency', 'price': Decimal('499.00'), 'limit': 20, 'days': 30},
    'PRO': {'name': 'Pro Enterprise', 'price': Decimal('999.00'), 'limit': 50, 'days': 30},
}


def _resolve_host_tenant(request):
    TenantModel = _find_model('Tenant', 'tenant')
    tenant = getattr(request.user, 'tenant', None)

    if not tenant and _is_super_admin(request.user) and TenantModel:
        tenant = getattr(request, 'tenant', None)
        if not tenant:
            slug_hint = (
                request.headers.get('X-Tenant-ID')
                or request.headers.get('X-Tenant-Slug')
                or request.query_params.get('tenant')
                or request.data.get('tenant_slug')
                or ''
            ).strip().lower()
            if slug_hint:
                tenant = TenantModel.objects.filter(subdomain_slug__iexact=slug_hint).first()
            else:
                tenant = TenantModel.objects.first()

    return tenant


def _serialize_subscription_state(tenant):
    now = timezone.now()
    sub, _ = TenantSubscription.objects.get_or_create(
        tenant=tenant,
        defaults={
            'plan': tenant.plan,
            'status': 'TRIAL' if _extract_plan_info(tenant.plan)[0] == 'FREE' else 'ACTIVE',
            'expires_at': now + timedelta(days=14 if _extract_plan_info(tenant.plan)[0] == 'FREE' else 30),
            'auto_renew': True,
        },
    )

    code, label, price = _extract_plan_info(tenant.plan)
    meta = SAAS_PLAN_CATALOG.get(code, SAAS_PLAN_CATALOG['FREE'])

    if sub.expires_at <= now and sub.status != 'EXPIRED':
        sub.status = 'EXPIRED'
        sub.save(update_fields=['status'])

    if tenant.status == 'BLOCKED':
        effective_status = 'EXPIRED'
    else:
        effective_status = sub.status

    diff_seconds = (sub.expires_at - now).total_seconds()
    days_left = max(0, math.ceil(diff_seconds / 86400))

    invoices_qs = SubscriptionInvoice.objects.filter(tenant=tenant, status='PAID').order_by('-created_at')
    invoices_data = [
        {
            'id': inv.id,
            'invoice_number': inv.invoice_number,
            'plan_code': inv.plan_code,
            'plan_name': inv.plan_name,
            'base_amount': float(inv.base_amount),
            'gst_amount': float(inv.gst_amount),
            'total_amount': float(inv.total_amount),
            'payment_method': inv.payment_method,
            'razorpay_order_id': inv.razorpay_order_id,
            'razorpay_payment_id': inv.razorpay_payment_id,
            'status': inv.status,
            'period_start': _iso(inv.period_start),
            'period_end': _iso(inv.period_end),
            'created_at': _iso(inv.created_at),
        }
        for inv in invoices_qs
    ]

    return {
        'tenant_id': tenant.id,
        'agency_name': tenant.agency_name,
        'subdomain_slug': tenant.subdomain_slug,
        'city': tenant.city,
        'tenant_status': tenant.status,
        'plan': code,
        'plan_name': label or meta['name'],
        'plan_price': float(price),
        'limit': meta['limit'],
        'status': effective_status,
        'started_at': _iso(sub.started_at),
        'expires_at': _iso(sub.expires_at),
        'days_left': days_left,
        'auto_renew': sub.auto_renew,
        'invoices': invoices_data,
    }


# ==================== 1. COMPLETE SAAS BILLING APIS ====================

@api_view(['GET', 'PATCH'])
@permission_classes([IsAuthenticated])
def host_subscription(request):
    if not _is_host_or_admin(request.user):
        return Response({'detail': 'Host or Super Admin access required.'}, status=status.HTTP_403_FORBIDDEN)

    tenant = _resolve_host_tenant(request)
    if not tenant:
        return Response({'detail': 'No linked agency tenant found.'}, status=status.HTTP_404_NOT_FOUND)

    # PATCH sirf auto_renew toggle allow karega (free mein paid plan switch blocked)
    if request.method == 'PATCH':
        if 'auto_renew' in request.data:
            sub, _ = TenantSubscription.objects.get_or_create(
                tenant=tenant,
                defaults={
                    'plan': tenant.plan,
                    'status': 'ACTIVE',
                    'expires_at': timezone.now() + timedelta(days=30),
                },
            )
            sub.auto_renew = bool(request.data.get('auto_renew'))
            sub.save(update_fields=['auto_renew'])
        elif 'plan' in request.data or 'plan_id' in request.data:
            return Response(
                {'detail': 'Direct plan changes require verified payment via create-order/ and verify-payment/.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

    return Response(_serialize_subscription_state(tenant))


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_subscription_order(request):
    if not _is_host_or_admin(request.user):
        return Response({'detail': 'Host or Super Admin access required.'}, status=status.HTTP_403_FORBIDDEN)

    tenant = _resolve_host_tenant(request)
    if not tenant:
        return Response({'detail': 'No linked agency tenant found.'}, status=status.HTTP_404_NOT_FOUND)

    plan_code = (request.data.get('plan') or '').strip().upper()
    if plan_code not in SAAS_PLAN_CATALOG:
        return Response({'detail': 'Invalid plan selected.'}, status=status.HTTP_400_BAD_REQUEST)

    meta = SAAS_PLAN_CATALOG[plan_code]

    # Free tier switch (no payment required)
    if plan_code == 'FREE':
        plan_obj = _get_or_create_plan('FREE')
        now = timezone.now()
        with transaction.atomic():
            tenant.plan = plan_obj
            tenant.save(update_fields=['plan'])
            TenantSubscription.objects.update_or_create(
                tenant=tenant,
                defaults={
                    'plan': plan_obj,
                    'status': 'TRIAL',
                    'started_at': now,
                    'expires_at': now + timedelta(days=meta['days']),
                    'auto_renew': False,
                },
            )
        return Response({'mode': 'FREE', 'subscription': _serialize_subscription_state(tenant)})

    # Server-side pricing + 18% GST calculation (never trust frontend amount)
    base_amount = meta['price']
    gst_amount = (base_amount * Decimal('0.18')).quantize(Decimal('0.01'))
    total_amount = (base_amount + gst_amount).quantize(Decimal('0.01'))
    amount_paise = int(total_amount * 100)

    inv_number = f"SUB-{timezone.now().strftime('%Y%m')}-{secrets.randbelow(900000) + 100000}"
    key_id = getattr(settings, 'RAZORPAY_KEY_ID', '')
    key_secret = getattr(settings, 'RAZORPAY_KEY_SECRET', '')

    if key_id and key_secret and razorpay is not None:
        try:
            client = razorpay.Client(auth=(key_id, key_secret))
            rzp_order = client.order.create({
                'amount': amount_paise,
                'currency': 'INR',
                'receipt': inv_number,
                'notes': {'tenant_slug': tenant.subdomain_slug, 'plan': plan_code},
            })
            order_id = rzp_order['id']
            mode = 'LIVE'
        except Exception as exc:
            return Response({'detail': f'Razorpay order error: {exc}'}, status=status.HTTP_502_BAD_GATEWAY)
    elif settings.DEBUG:
        order_id = f"order_test_{secrets.token_hex(8)}"
        mode = 'TEST'
    else:
        return Response(
            {'detail': 'Razorpay server keys are not configured.'},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    invoice = SubscriptionInvoice.objects.create(
        invoice_number=inv_number,
        tenant=tenant,
        plan_code=plan_code,
        plan_name=meta['name'],
        base_amount=base_amount,
        gst_amount=gst_amount,
        total_amount=total_amount,
        razorpay_order_id=order_id,
        status='CREATED',
    )

    return Response({
        'mode': mode,
        'invoice_id': invoice.id,
        'invoice_number': invoice.invoice_number,
        'razorpay_key_id': key_id if mode == 'LIVE' else '',
        'razorpay_order_id': order_id,
        'amount_paise': amount_paise,
        'base_amount': float(base_amount),
        'gst_amount': float(gst_amount),
        'total_amount': float(total_amount),
        'plan_code': plan_code,
        'plan_name': meta['name'],
    }, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def verify_subscription_payment(request):
    if not _is_host_or_admin(request.user):
        return Response({'detail': 'Host or Super Admin access required.'}, status=status.HTTP_403_FORBIDDEN)

    tenant = _resolve_host_tenant(request)
    if not tenant:
        return Response({'detail': 'No linked agency tenant found.'}, status=status.HTTP_404_NOT_FOUND)

    invoice_id = request.data.get('invoice_id')
    order_id = (request.data.get('razorpay_order_id') or '').strip()
    payment_id = (request.data.get('razorpay_payment_id') or '').strip()
    signature = (request.data.get('razorpay_signature') or '').strip()
    payment_method = (request.data.get('payment_method') or 'UPI').strip().upper()

    invoice = SubscriptionInvoice.objects.filter(id=invoice_id, tenant=tenant).first()
    if not invoice:
        return Response({'detail': 'Subscription invoice not found.'}, status=status.HTTP_404_NOT_FOUND)

    if invoice.status == 'PAID':
        return Response({'message': 'Invoice already paid.', 'subscription': _serialize_subscription_state(tenant)})

    if order_id != invoice.razorpay_order_id:
        return Response({'detail': 'Order ID mismatch.'}, status=status.HTTP_400_BAD_REQUEST)

    if invoice.razorpay_order_id.startswith('order_test_'):
        if not settings.DEBUG:
            return Response({'detail': 'Test orders are disabled in production.'}, status=status.HTTP_403_FORBIDDEN)
        payment_id = payment_id or f"pay_test_{secrets.token_hex(6)}"
    else:
        key_secret = getattr(settings, 'RAZORPAY_KEY_SECRET', '')
        if not key_secret or not payment_id or not signature:
            return Response({'detail': 'Missing Razorpay signature verification data.'}, status=status.HTTP_400_BAD_REQUEST)
        expected_sig = hmac.new(
            key_secret.encode('utf-8'),
            f"{order_id}|{payment_id}".encode('utf-8'),
            hashlib.sha256,
        ).hexdigest()
        if not hmac.compare_digest(expected_sig, signature):
            invoice.status = 'FAILED'
            invoice.save(update_fields=['status'])
            return Response({'detail': 'Invalid payment signature. Verification failed.'}, status=status.HTTP_400_BAD_REQUEST)

    plan_obj = _get_or_create_plan(invoice.plan_code)
    meta = SAAS_PLAN_CATALOG.get(invoice.plan_code, SAAS_PLAN_CATALOG['STARTER'])
    now = timezone.now()

    with transaction.atomic():
        existing_sub = TenantSubscription.objects.filter(tenant=tenant).first()
        current_code = _extract_plan_info(tenant.plan)[0]
        if (
            existing_sub
            and existing_sub.status == 'ACTIVE'
            and current_code == invoice.plan_code
            and existing_sub.expires_at > now
        ):
            period_start = existing_sub.expires_at
        else:
            period_start = now
        period_end = period_start + timedelta(days=meta['days'])

        invoice.status = 'PAID'
        invoice.payment_method = payment_method
        invoice.razorpay_payment_id = payment_id
        invoice.razorpay_signature = signature
        invoice.period_start = period_start
        invoice.period_end = period_end
        invoice.save()

        tenant.plan = plan_obj
        tenant.save(update_fields=['plan'])

        TenantSubscription.objects.update_or_create(
            tenant=tenant,
            defaults={
                'plan': plan_obj,
                'status': 'ACTIVE',
                'started_at': now,
                'expires_at': period_end,
                'auto_renew': True,
            },
        )

    return Response({
        'message': f'{invoice.plan_name} activated successfully!',
        'invoice_number': invoice.invoice_number,
        'subscription': _serialize_subscription_state(tenant),
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def download_subscription_invoice_pdf(request, invoice_id):
    invoice = SubscriptionInvoice.objects.select_related('tenant').filter(id=invoice_id).first()
    if not invoice:
        return Response({'detail': 'Invoice not found.'}, status=status.HTTP_404_NOT_FOUND)

    user_tenant_id = getattr(request.user, 'tenant_id', None)
    if not _is_super_admin(request.user) and invoice.tenant_id != user_tenant_id:
        return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)

    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.lib.units import mm
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    cgst = (invoice.gst_amount / Decimal('2')).quantize(Decimal('0.01'))
    sgst = invoice.gst_amount - cgst

    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=18 * mm, leftMargin=18 * mm, topMargin=18 * mm, bottomMargin=18 * mm)
    styles = getSampleStyleSheet()
    elements = []

    seller_name = getattr(settings, 'PLATFORM_LEGAL_NAME', 'serveAdda Technologies Pvt. Ltd.')
    seller_gstin = getattr(settings, 'PLATFORM_GSTIN', 'UNREGISTERED-DEMO')

    elements.append(Paragraph(f"<b>{seller_name}</b>", styles['Title']))
    elements.append(Paragraph(f"TAX INVOICE (SaaS Subscription) | GSTIN: {seller_gstin}", styles['Normal']))
    elements.append(Spacer(1, 10))

    meta_table = Table([
        ['Invoice Number:', invoice.invoice_number, 'Invoice Date:', invoice.created_at.strftime('%d %b %Y')],
        ['Billed To:', invoice.tenant.agency_name, 'Tenant Slug:', invoice.tenant.subdomain_slug],
        ['City:', invoice.tenant.city, 'Status:', invoice.status],
        ['Payment Mode:', f"Razorpay ({invoice.payment_method})", 'Txn ID:', invoice.razorpay_payment_id or '-'],
    ], colWidths=[34 * mm, 55 * mm, 32 * mm, 53 * mm])
    meta_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#F8FAFC')),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#CBD5E1')),
        ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
        ('FONTNAME', (2, 0), (2, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 9),
        ('PADDING', (0, 0), (-1, -1), 6),
    ]))
    elements.append(meta_table)
    elements.append(Spacer(1, 16))

    validity = (
        f"{invoice.period_start.strftime('%d %b %Y')} to {invoice.period_end.strftime('%d %b %Y')}"
        if invoice.period_start and invoice.period_end
        else '30 Days'
    )
    items_table = Table([
        ['Description', 'Validity Period', 'Amount (INR)'],
        [f"{invoice.plan_name} ({invoice.plan_code} Tier)", validity, f"INR {invoice.base_amount:.2f}"],
        ['', 'CGST (9%)', f"INR {cgst:.2f}"],
        ['', 'SGST (9%)', f"INR {sgst:.2f}"],
        ['', 'Total Paid', f"INR {invoice.total_amount:.2f}"],
    ], colWidths=[80 * mm, 58 * mm, 36 * mm])
    items_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#0F172A')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTNAME', (1, -1), (-1, -1), 'Helvetica-Bold'),
        ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor('#EEF2FF')),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#CBD5E1')),
        ('ALIGN', (2, 0), (2, -1), 'RIGHT'),
        ('FONTSIZE', (0, 0), (-1, -1), 9.5),
        ('PADDING', (0, 0), (-1, -1), 8),
    ]))
    elements.append(items_table)
    elements.append(Spacer(1, 20))
    elements.append(Paragraph("This is a computer-generated GST tax invoice and does not require a physical signature.", styles['Italic']))

    doc.build(elements)
    pdf_bytes = buffer.getvalue()
    buffer.close()

    resp = HttpResponse(pdf_bytes, content_type='application/pdf')
    resp['Content-Disposition'] = f'attachment; filename="{invoice.invoice_number}.pdf"'
    return resp


# ==================== 2. FORGOT PASSWORD (6-DIGIT OTP) ====================

@api_view(['POST'])
@permission_classes([AllowAny])
def forgot_password_request(request):
    email = (request.data.get('email') or '').strip().lower()
    if not email:
        return Response({'detail': 'Email address is required.'}, status=status.HTTP_400_BAD_REQUEST)

    generic_msg = 'If an account exists with this email, a 6-digit OTP has been sent (valid for 10 minutes).'
    if settings.DEBUG and settings.EMAIL_BACKEND == 'django.core.mail.backends.console.EmailBackend':
        generic_msg += ' Development mode: check the Django backend terminal for the OTP, or configure SMTP in backend/.env.'
    user = User.objects.filter(email__iexact=email, is_active=True).first()
    if not user:
        return Response({'message': generic_msg}, status=status.HTTP_200_OK)

    now = timezone.now()
    last_otp = PasswordResetOTP.objects.filter(user=user).first()
    if last_otp and (now - last_otp.created_at).total_seconds() < 60:
        return Response({'message': generic_msg}, status=status.HTTP_200_OK)

    otp = f"{secrets.randbelow(900000) + 100000}"
    PasswordResetOTP.objects.filter(user=user, is_used=False).update(is_used=True)
    PasswordResetOTP.objects.create(
        user=user,
        otp_hash=make_password(otp),
        expires_at=now + timedelta(minutes=10),
    )

    try:
        send_mail(
            subject='serveAdda Password Reset OTP',
            message=(
                f"Hello {_get_user_display_name(user)},\n\n"
                f"Your 6-digit password reset OTP is: {otp}\n"
                f"This OTP expires in 10 minutes.\n\n"
                f"If you did not request this, please ignore this email."
            ),
            from_email=getattr(settings, 'DEFAULT_FROM_EMAIL', 'no-reply@serveadda.com'),
            recipient_list=[user.email],
            fail_silently=False,
        )
    except Exception as exc:
        if settings.DEBUG:
            return Response({'detail': f'Email send error: {exc}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    return Response({'message': generic_msg}, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([AllowAny])
def reset_password_confirm(request):
    email = (request.data.get('email') or '').strip().lower()
    otp = (request.data.get('otp') or '').strip()
    new_password = request.data.get('new_password') or ''

    if not email or not otp or not new_password:
        return Response({'detail': 'Email, OTP, and new password are required.'}, status=status.HTTP_400_BAD_REQUEST)

    if len(new_password) < 6:
        return Response({'detail': 'Password must be at least 6 characters long.'}, status=status.HTTP_400_BAD_REQUEST)

    user = User.objects.filter(email__iexact=email, is_active=True).first()
    if not user:
        return Response({'detail': 'Invalid or expired OTP.'}, status=status.HTTP_400_BAD_REQUEST)

    record = PasswordResetOTP.objects.filter(user=user, is_used=False).first()
    if not record or record.expires_at < timezone.now():
        return Response({'detail': 'OTP has expired. Please request a new one.'}, status=status.HTTP_400_BAD_REQUEST)

    if record.attempts >= 5:
        record.is_used = True
        record.save(update_fields=['is_used'])
        return Response({'detail': 'Too many invalid attempts. Please request a new OTP.'}, status=status.HTTP_429_TOO_MANY_REQUESTS)

    if not check_password(otp, record.otp_hash):
        record.attempts += 1
        record.save(update_fields=['attempts'])
        return Response({'detail': f'Incorrect OTP ({5 - record.attempts} attempts remaining).'}, status=status.HTTP_400_BAD_REQUEST)

    with transaction.atomic():
        user.set_password(new_password)
        user.save(update_fields=['password'])
        record.is_used = True
        record.save(update_fields=['is_used'])

    return Response({'message': 'Password reset successful! You can now sign in.'}, status=status.HTTP_200_OK)


# ==================== 3. REAL-TIME MAP & TRACKING API ====================

def _haversine_km(lat1, lng1, lat2, lng2):
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


@api_view(['GET', 'PATCH'])
@permission_classes([IsAuthenticated])
def booking_location_api(request, booking_id):
    booking = Booking.objects.select_related('tenant', 'customer', 'service').filter(id=booking_id).first()
    if not booking:
        return Response({'detail': 'Booking not found.'}, status=status.HTTP_404_NOT_FOUND)

    is_admin = _is_super_admin(request.user)
    is_customer = booking.customer_id == request.user.id
    is_agency_host = str(getattr(request.user, 'role', '')).upper() == 'HOST' and getattr(request.user, 'tenant_id', None) == booking.tenant_id

    if not (is_admin or is_customer or is_agency_host):
        return Response({'detail': 'Access denied for this booking location.'}, status=status.HTTP_403_FORBIDDEN)

    loc, _ = BookingLocation.objects.get_or_create(booking=booking)

    if request.method == 'PATCH':
        def _valid_coord(val, low, high):
            try:
                num = float(val)
                return num if low <= num <= high else None
            except (TypeError, ValueError):
                return None

        updated = []
        if is_customer or is_admin:
            if 'customer_lat' in request.data and 'customer_lng' in request.data:
                clat = _valid_coord(request.data.get('customer_lat'), -90, 90)
                clng = _valid_coord(request.data.get('customer_lng'), -180, 180)
                if clat is not None and clng is not None:
                    loc.customer_lat = clat
                    loc.customer_lng = clng
                    updated.extend(['customer_lat', 'customer_lng'])

        if is_agency_host or is_admin:
            if 'tech_lat' in request.data and 'tech_lng' in request.data:
                tlat = _valid_coord(request.data.get('tech_lat'), -90, 90)
                tlng = _valid_coord(request.data.get('tech_lng'), -180, 180)
                if tlat is not None and tlng is not None:
                    loc.tech_lat = tlat
                    loc.tech_lng = tlng
                    updated.extend(['tech_lat', 'tech_lng'])
            if 'is_tracking_active' in request.data:
                loc.is_tracking_active = bool(request.data.get('is_tracking_active'))
                updated.append('is_tracking_active')

        if updated:
            loc.save()

    distance_km = None
    eta_mins = None
    if None not in (loc.customer_lat, loc.customer_lng, loc.tech_lat, loc.tech_lng):
        distance_km = _haversine_km(loc.tech_lat, loc.tech_lng, loc.customer_lat, loc.customer_lng)
        eta_mins = max(1, round((distance_km / 25.0) * 60)) if distance_km > 0.05 else 0

    return Response({
        'booking_id': booking.id,
        'status': booking.status,
        'address': booking.address,
        'customer_lat': loc.customer_lat,
        'customer_lng': loc.customer_lng,
        'tech_lat': loc.tech_lat,
        'tech_lng': loc.tech_lng,
        'is_tracking_active': loc.is_tracking_active,
        'distance_km': distance_km,
        'eta_mins': eta_mins,
        'updated_at': _iso(loc.updated_at),
    })
# ==================== REVIEWS API ====================

@api_view(['GET', 'POST'])
@permission_classes([AllowAny])
def reviews_collection(request):
    from .models import ServiceReview

    if request.method == 'GET':
        tenant_slug = (request.query_params.get('tenant') or '').strip().lower()
        qs = ServiceReview.objects.all()
        if tenant_slug:
            qs = qs.filter(tenant_slug__iexact=tenant_slug)

        data = [
            {
                'id': r.id,
                'booking_id': r.booking_id,
                'tenant_slug': r.tenant_slug,
                'service_name': r.service_name,
                'customer_name': r.customer_name,
                'rating': r.rating,
                'comment': r.comment,
                'created_at': r.created_at.isoformat(),
            }
            for r in qs
        ]
        return Response(data)

    if not request.user or not request.user.is_authenticated:
        return Response({'detail': 'Please sign in to submit a review.'}, status=status.HTTP_401_UNAUTHORIZED)

    try:
        booking_id_int = int(request.data.get('booking_id'))
        rating_val = max(1, min(5, int(request.data.get('rating'))))
    except (TypeError, ValueError):
        return Response({'detail': 'Valid booking_id and rating (1-5) are required.'}, status=status.HTTP_400_BAD_REQUEST)

    BookingModel = _find_model('Booking', 'booking')
    booking = (
        BookingModel.objects.select_related('tenant', 'service', 'customer').filter(id=booking_id_int).first()
        if BookingModel else None
    )

    if booking:
        if getattr(booking, 'customer_id', None) != request.user.id and not _is_super_admin(request.user):
            return Response({'detail': 'You can only review your own bookings.'}, status=status.HTTP_403_FORBIDDEN)
        if str(getattr(booking, 'status', '')).upper() != 'COMPLETED':
            return Response({'detail': 'You can review this service after the host marks the work completed.'}, status=status.HTTP_400_BAD_REQUEST)
        if not Payment.objects.filter(booking=booking, status='SUCCESS').exists():
            return Response({'detail': 'Please complete payment before rating this service.'}, status=status.HTTP_400_BAD_REQUEST)
        resolved_tenant = getattr(booking.tenant, 'subdomain_slug', 'cleanpro') if booking.tenant else 'cleanpro'
        resolved_service = (
            getattr(booking.service, 'title', getattr(booking.service, 'name', f'Booking #{booking_id_int}'))
            if booking.service else f'Booking #{booking_id_int}'
        )
    else:
        resolved_tenant = (request.data.get('tenant_slug') or 'cleanpro').strip().lower()
        resolved_service = (request.data.get('service_name') or f'Booking #{booking_id_int}').strip()

    user_email = getattr(request.user, 'email', '')
    user_name = _get_user_display_name(request.user) or 'Verified Customer'

    if ServiceReview.objects.filter(booking_id=booking_id_int).exists():
        return Response({'detail': 'A review has already been submitted for this booking.'}, status=status.HTTP_400_BAD_REQUEST)

    review = ServiceReview.objects.create(
        booking_id=booking_id_int,
        **{
            'tenant_slug': resolved_tenant.lower(),
            'service_name': resolved_service,
            'customer_name': (request.data.get('customer_name') or user_name).strip(),
            'customer_email': user_email,
            'rating': rating_val,
            'comment': (request.data.get('comment') or '').strip(),
        },
    )

    return Response(
        {
            'id': review.id,
            'booking_id': review.booking_id,
            'tenant_slug': review.tenant_slug,
            'service_name': review.service_name,
            'customer_name': review.customer_name,
            'rating': review.rating,
            'comment': review.comment,
            'created_at': review.created_at.isoformat(),
        },
        status=status.HTTP_201_CREATED,
    )


# ==================== SUPER ADMIN CROSS-TENANT APIS ====================

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def superadmin_overview(request):
    if not _is_super_admin(request.user):
        return Response({'detail': 'Super Admin access required.'}, status=status.HTTP_403_FORBIDDEN)

    UserModel = get_user_model()
    TenantModel = _find_model('Tenant', 'tenant')
    CategoryModel = _find_model('Category', 'categor')
    ServiceModel = _find_model('Service', 'service', exclude='review')
    BookingModel = _find_model('Booking', 'booking')
    PaymentModel = _find_model('Payment', 'payment')
    ReviewModel = _find_model('ServiceReview', 'review')

    all_users = list(UserModel.objects.select_related('tenant').all().order_by('-id'))
    all_tenants = list(TenantModel.objects.select_related('plan').all().order_by('-id')) if TenantModel else []
    all_categories = list(CategoryModel.objects.all().order_by('id')) if CategoryModel else []
    all_services = list(ServiceModel.objects.all().order_by('-id')) if ServiceModel else []
    all_bookings = list(BookingModel.objects.select_related('service', 'slot', 'customer', 'tenant').all().order_by('-id')) if BookingModel else []
    all_payments = list(PaymentModel.objects.all().order_by('-id')) if PaymentModel else []
    all_reviews = list(ReviewModel.objects.all().order_by('-created_at')) if ReviewModel else []

    # Keep the latest payment per booking (do not overwrite newer with older)
    payment_by_booking = {}
    for p in all_payments:
        b_id = getattr(p, 'booking_id', None) or (getattr(p, 'booking', None).id if getattr(p, 'booking', None) else None)
        if str(getattr(p, 'status', '')).upper() == 'SUCCESS' and b_id and b_id not in payment_by_booking:
            payment_by_booking[b_id] = p

    users_data = []
    owner_by_tenant_id = {}
    for u in all_users:
        t_obj = getattr(u, 'tenant', None)
        role = str(getattr(u, 'role', '') or ('SUPER_ADMIN' if u.is_superuser else 'CUSTOMER')).upper()
        full_name = _get_user_display_name(u)
        if t_obj and role == 'HOST' and t_obj.id not in owner_by_tenant_id:
            owner_by_tenant_id[t_obj.id] = u.email

        users_data.append({
            'id': u.id,
            'username': getattr(u, 'username', ''),
            'full_name': full_name,
            'email': getattr(u, 'email', ''),
            'phone': getattr(u, 'phone', ''),
            'role': role,
            'tenant_id': t_obj.id if t_obj else None,
            'tenant_slug': getattr(t_obj, 'subdomain_slug', '') if t_obj else '',
            'tenant_name': getattr(t_obj, 'agency_name', '') if t_obj else '',
            'is_active': bool(getattr(u, 'is_active', True)),
            'is_superuser': bool(getattr(u, 'is_superuser', False)),
            'date_joined': _iso(getattr(u, 'date_joined', getattr(u, 'created_at', None))),
        })

    bookings_data = []
    tenant_gmv = {}
    tenant_bookings_count = {}
    global_gmv = 0.0
    collected_revenue = 0.0
    pending_revenue = 0.0

    for b in all_bookings:
        srv = getattr(b, 'service', None)
        slot = getattr(b, 'slot', None)
        cust = getattr(b, 'customer', None) or getattr(b, 'user', None)
        t_obj = getattr(b, 'tenant', None) or (getattr(srv, 'tenant', None) if srv else None)
        pay = payment_by_booking.get(b.id)

        raw_status = str(getattr(b, 'status', 'PENDING') or 'PENDING').upper()
        pay_status = str(getattr(b, 'payment_status', '') or '').upper()
        is_paid = bool(pay) or bool(getattr(b, 'is_paid', False)) or raw_status == 'PAID' or pay_status in ('PAID', 'SUCCESS', 'COMPLETED')

        base_price = _to_float(
            getattr(b, 'base_price', None),
            getattr(srv, 'base_price', None) if srv else None,
            getattr(srv, 'price', None) if srv else None,
            getattr(b, 'total_amount', None),
            getattr(b, 'total_price', None),
        )
        gst_amount = round(base_price * 0.18, 2)
        expected_total = round(base_price + gst_amount, 2)
        pay_amt = _to_float(getattr(pay, 'amount', None) if pay else None)
        total_amount = round(pay_amt if pay_amt >= expected_total - 1 else expected_total, 2)

        t_id = t_obj.id if t_obj else None
        if t_id:
            tenant_bookings_count[t_id] = tenant_bookings_count.get(t_id, 0) + 1

        if raw_status not in ('CANCELLED', 'REJECTED'):
            global_gmv += total_amount
            if t_id:
                tenant_gmv[t_id] = tenant_gmv.get(t_id, 0.0) + total_amount
            if is_paid:
                collected_revenue += total_amount
            else:
                pending_revenue += total_amount

        cust_name = _get_user_display_name(cust) or f'Customer #{getattr(b, "customer_id", "")}'

        bookings_data.append({
            'id': b.id,
            'customer_name': cust_name,
            'customer_email': getattr(cust, 'email', '') if cust else '',
            'service_id': srv.id if srv else None,
            'service_name': getattr(srv, 'title', getattr(srv, 'name', f'Service #{getattr(b, "service_id", "")}')) if srv else f'Service #{getattr(b, "service_id", "")}',
            'tenant_id': t_id,
            'tenant_slug': getattr(t_obj, 'subdomain_slug', '') if t_obj else '',
            'tenant_name': getattr(t_obj, 'agency_name', 'Platform') if t_obj else 'Platform',
            'slot_date': _iso(getattr(slot, 'slot_date', getattr(slot, 'date', None))) if slot else '',
            'slot_time': str(getattr(slot, 'start_time', ''))[:5] if slot else '',
            'status': 'PAID' if is_paid else raw_status,
            'raw_status': raw_status,
            'is_paid': is_paid,
            'base_price': round(base_price, 2),
            'gst_amount': gst_amount,
            'total_amount': total_amount,
            'address': getattr(b, 'address', '') or '',
            'created_at': _iso(getattr(b, 'created_at', None)),
        })

    services_by_tenant = {}
    services_by_category = {}
    for s in all_services:
        t_id = getattr(s, 'tenant_id', None) or (getattr(s, 'tenant', None).id if getattr(s, 'tenant', None) else None)
        c_id = getattr(s, 'category_id', None) or (getattr(s, 'category', None).id if getattr(s, 'category', None) else None)
        if t_id:
            services_by_tenant[t_id] = services_by_tenant.get(t_id, 0) + 1
        if c_id:
            services_by_category[c_id] = services_by_category.get(c_id, 0) + 1

    saas_mrr = 0.0
    tenants_data = []
    for t in all_tenants:
        plan_code, plan_label, plan_price = _extract_plan_info(t.plan)
        t_status = str(t.status or 'PENDING').upper()
        if t_status == 'ACTIVE':
            saas_mrr += plan_price

        tenants_data.append({
            'id': t.id,
            'name': t.agency_name,
            'slug': t.subdomain_slug,
            'city': t.city,
            'owner_email': owner_by_tenant_id.get(t.id, ''),
            'plan': plan_code,
            'plan_label': plan_label,
            'plan_price': plan_price,
            'status': t_status,
            'services_count': services_by_tenant.get(t.id, 0),
            'bookings_count': tenant_bookings_count.get(t.id, 0),
            'gmv': round(tenant_gmv.get(t.id, 0.0), 2),
            'created_at': _iso(t.created_at),
        })

    categories_data = [
        {
            'id': c.id,
            'name': getattr(c, 'name', getattr(c, 'title', f'Category #{c.id}')),
            'description': getattr(c, 'description', '') or '',
            'services_count': services_by_category.get(c.id, 0),
        }
        for c in all_categories
    ]

    reviews_data = [
        {
            'id': r.id,
            'booking_id': getattr(r, 'booking_id', None),
            'tenant_slug': getattr(r, 'tenant_slug', ''),
            'service_name': getattr(r, 'service_name', ''),
            'customer_name': getattr(r, 'customer_name', ''),
            'rating': int(getattr(r, 'rating', 5)),
            'comment': getattr(r, 'comment', ''),
            'created_at': _iso(getattr(r, 'created_at', None)),
        }
        for r in all_reviews
    ]

    avg_rating = round(sum(r['rating'] for r in reviews_data) / len(reviews_data), 1) if reviews_data else 0.0

    kpis = {
        'global_gmv': round(global_gmv, 2),
        'collected_revenue': round(collected_revenue, 2),
        'pending_revenue': round(pending_revenue, 2),
        'saas_mrr': round(saas_mrr, 2),
        'total_tenants': len(tenants_data),
        'active_tenants': sum(1 for t in tenants_data if t['status'] == 'ACTIVE'),
        'pending_tenants': sum(1 for t in tenants_data if t['status'] == 'PENDING'),
        'blocked_tenants': sum(1 for t in tenants_data if t['status'] == 'BLOCKED'),
        'total_users': len(users_data),
        'total_customers': sum(1 for u in users_data if u['role'] == 'CUSTOMER'),
        'total_hosts': sum(1 for u in users_data if u['role'] == 'HOST'),
        'total_bookings': len(bookings_data),
        'pending_bookings': sum(1 for b in bookings_data if b['raw_status'] == 'PENDING'),
        'in_progress_bookings': sum(1 for b in bookings_data if b['raw_status'] in ('IN_PROGRESS', 'IN-PROGRESS', 'CONFIRMED')),
        'completed_bookings': sum(1 for b in bookings_data if b['is_paid'] or b['raw_status'] in ('COMPLETED', 'PAID')),
        'cancelled_bookings': sum(1 for b in bookings_data if b['raw_status'] in ('CANCELLED', 'REJECTED')),
        'total_services': len(all_services),
        'total_categories': len(categories_data),
        'total_reviews': len(reviews_data),
        'avg_rating': avg_rating,
    }

    return Response({
        'kpis': kpis,
        'tenants': tenants_data,
        'users': users_data,
        'bookings': bookings_data,
        'categories': categories_data,
        'reviews': reviews_data,
    })


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def superadmin_tenant_action(request, tenant_id):
    if not _is_super_admin(request.user):
        return Response({'detail': 'Super Admin access required.'}, status=status.HTTP_403_FORBIDDEN)

    TenantModel = _find_model('Tenant', 'tenant')
    tenant = TenantModel.objects.filter(id=tenant_id).first()
    if not tenant:
        return Response({'detail': 'Tenant not found.'}, status=status.HTTP_404_NOT_FOUND)

    updated = []

    raw_status = (request.data.get('status') or '').strip().upper()
    if raw_status == 'SUSPENDED':
        raw_status = 'BLOCKED'
    if raw_status in ('PENDING', 'ACTIVE', 'BLOCKED'):
        tenant.status = raw_status
        updated.append('status')

    new_plan = (request.data.get('plan') or '').strip().upper()
    if new_plan in ('FREE', 'STARTER', 'PRO'):
        plan_obj = _get_or_create_plan(new_plan)
        if plan_obj:
            tenant.plan = plan_obj
            updated.append('plan')

    if updated:
        tenant.save(update_fields=updated)

    code, label, _ = _extract_plan_info(tenant.plan)
    return Response({
        'message': f'Agency "{tenant.agency_name}" updated successfully.',
        'id': tenant.id,
        'status': tenant.status,
        'plan': code,
        'plan_label': label,
    })


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def superadmin_user_action(request, user_id):
    if not _is_super_admin(request.user):
        return Response({'detail': 'Super Admin access required.'}, status=status.HTTP_403_FORBIDDEN)

    UserModel = get_user_model()
    target = UserModel.objects.filter(id=user_id).first()
    if not target:
        return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)

    if target.id == request.user.id and request.data.get('is_active') is False:
        return Response({'detail': 'You cannot suspend your own Super Admin account.'}, status=status.HTTP_400_BAD_REQUEST)

    if 'is_active' in request.data:
        target.is_active = bool(request.data.get('is_active'))
        target.save(update_fields=['is_active'])

    return Response({'message': 'User status updated.', 'id': target.id, 'is_active': target.is_active})


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def superadmin_booking_action(request, booking_id):
    if not _is_super_admin(request.user):
        return Response({'detail': 'Super Admin access required.'}, status=status.HTTP_403_FORBIDDEN)

    BookingModel = _find_model('Booking', 'booking')
    booking = BookingModel.objects.select_related('slot').filter(id=booking_id).first()
    if not booking:
        return Response({'detail': 'Booking not found.'}, status=status.HTTP_404_NOT_FOUND)

    new_status = request.data.get('status')
    if not new_status:
        return Response({'detail': 'Status is required.'}, status=status.HTTP_400_BAD_REQUEST)

    field = booking._meta.get_field('status')
    valid_choice = None
    if field.choices:
        for val, _ in field.choices:
            if str(val).lower().replace('-', '_') == str(new_status).lower().replace('-', '_'):
                valid_choice = val
                break
    else:
        valid_choice = new_status

    if not valid_choice:
        return Response({'detail': f'Invalid booking status "{new_status}".'}, status=status.HTTP_400_BAD_REQUEST)

    with transaction.atomic():
        booking.status = valid_choice
        booking.save(update_fields=['status'])
        if str(valid_choice).upper() in ('CANCELLED', 'REJECTED') and getattr(booking, 'slot', None):
            booking.slot.is_booked = False
            booking.slot.save(update_fields=['is_booked'])

    return Response({'message': f'Booking #{booking.id} updated.', 'status': booking.status})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def superadmin_category_create(request):
    if not _is_super_admin(request.user):
        return Response({'detail': 'Super Admin access required.'}, status=status.HTTP_403_FORBIDDEN)

    CategoryModel = _find_model('Category', 'categor')
    name = (request.data.get('name') or '').strip()
    description = (request.data.get('description') or '').strip()

    if not name:
        return Response({'detail': 'Category name is required.'}, status=status.HTTP_400_BAD_REQUEST)

    c_fields = {f.name for f in CategoryModel._meta.fields}
    kwargs = {}
    if 'name' in c_fields:
        kwargs['name'] = name
    elif 'title' in c_fields:
        kwargs['title'] = name
    if 'description' in c_fields:
        kwargs['description'] = description
    if 'slug' in c_fields:
        kwargs['slug'] = slugify(name)
    if 'tenant' in c_fields:
        TenantModel = _find_model('Tenant', 'tenant')
        first_tenant = TenantModel.objects.first() if TenantModel else None
        if first_tenant:
            kwargs['tenant'] = first_tenant

    try:
        cat = CategoryModel.objects.create(**kwargs)
    except IntegrityError:
        return Response({'detail': f'Category "{name}" already exists.'}, status=status.HTTP_400_BAD_REQUEST)

    return Response({'id': cat.id, 'name': name, 'description': description}, status=status.HTTP_201_CREATED)


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def superadmin_category_detail(request, cat_id):
    if not _is_super_admin(request.user):
        return Response({'detail': 'Super Admin access required.'}, status=status.HTTP_403_FORBIDDEN)

    CategoryModel = _find_model('Category', 'categor')
    cat = CategoryModel.objects.filter(id=cat_id).first()
    if not cat:
        return Response({'detail': 'Category not found.'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'DELETE':
        cat.delete()
        return Response({'message': 'Category deleted.'})

    c_fields = {f.name for f in CategoryModel._meta.fields}
    name = (request.data.get('name') or '').strip()
    description = request.data.get('description')
    if name:
        if 'name' in c_fields:
            cat.name = name
        elif 'title' in c_fields:
            cat.title = name
    if description is not None and 'description' in c_fields:
        cat.description = description
    cat.save()
    return Response({'id': cat.id, 'message': 'Category updated.'})


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def superadmin_review_delete(request, review_id):
    if not _is_super_admin(request.user):
        return Response({'detail': 'Super Admin access required.'}, status=status.HTTP_403_FORBIDDEN)

    ReviewModel = _find_model('ServiceReview', 'review')
    rev = ReviewModel.objects.filter(id=review_id).first() if ReviewModel else None
    if not rev:
        return Response({'detail': 'Review not found.'}, status=status.HTTP_404_NOT_FOUND)

    rev.delete()
    return Response({'message': 'Review removed by Super Admin.'})
