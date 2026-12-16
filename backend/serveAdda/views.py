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