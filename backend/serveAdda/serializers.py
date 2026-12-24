from rest_framework import serializers
from django.contrib.auth import get_user_model
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from .models import *


User = get_user_model()

class UserRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)
    tenant_slug = serializers.CharField(write_only=True, required=False) # Host ke liye tenant pass karne ka option

    class Meta:
        model = User
        fields = ('full_name', 'email', 'password', 'role', 'phone', 'tenant_slug')

    def create(self, validated_data):
        tenant_slug = validated_data.pop('tenant_slug', None)
        tenant = None
        
        # Agar Host register kar raha hai, toh uski agency (tenant) find karein
        if tenant_slug:
            try:
                tenant = Tenant.objects.get(subdomain_slug=tenant_slug)
            except Tenant.DoesNotExist:
                raise serializers.ValidationError({"error": "Invalid Tenant Subdomain"})

        user = User.objects.create_user(
            email=validated_data['email'],
            full_name=validated_data['full_name'],
            password=validated_data['password'],
            role=validated_data.get('role', 'CUSTOMER'),
            phone=validated_data.get('phone', ''),
            tenant=tenant
        )
        return user

class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = '__all__'
        read_only_fields = ('tenant',) # Ye backend se automatically assign hoga

class ServiceSerializer(serializers.ModelSerializer):
    tenant_name = serializers.CharField(source='tenant.agency_name', read_only=True)
    tenant_slug = serializers.CharField(source='tenant.subdomain_slug', read_only=True)
    rating = serializers.SerializerMethodField()
    review_count = serializers.SerializerMethodField()

    def _review_stats(self, obj):
        cache = getattr(self, '_service_review_stats', {})
        if obj.pk in cache:
            return cache[obj.pk]

        from django.db.models import Avg, Count
        from .models import ServiceReview

        result = ServiceReview.objects.filter(
            tenant_slug=obj.tenant.subdomain_slug,
            service_name=obj.title,
        ).aggregate(rating=Avg('rating'), review_count=Count('id'))
        cache[obj.pk] = result
        self._service_review_stats = cache
        return result

    def get_rating(self, obj):
        return self._review_stats(obj)['rating']

    def get_review_count(self, obj):
        return self._review_stats(obj)['review_count']

    class Meta:
        model = Service
        fields = '__all__'
        read_only_fields = ('tenant', 'tenant_name', 'tenant_slug', 'rating', 'review_count')
    
from .models import Category, Service, ServiceSlot

class ServiceSlotSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceSlot
        fields = '__all__'
        read_only_fields = ('tenant',)

class BookingSerializer(serializers.ModelSerializer):
    tenant = serializers.PrimaryKeyRelatedField(source='service.tenant', read_only=True)
    customer_name = serializers.CharField(source='customer.full_name', read_only=True)
    customer_email = serializers.EmailField(source='customer.email', read_only=True)
    customer_phone = serializers.CharField(source='customer.phone', read_only=True)
    service_name = serializers.CharField(source='service.title', read_only=True)
    service_description = serializers.CharField(source='service.description', read_only=True, allow_null=True)
    service_category_name = serializers.CharField(source='service.category.name', read_only=True)
    service_base_price = serializers.DecimalField(
        source='service.base_price', max_digits=10, decimal_places=2, read_only=True
    )
    service_duration_mins = serializers.IntegerField(source='service.duration_mins', read_only=True)
    tenant_name = serializers.CharField(source='service.tenant.agency_name', read_only=True)
    tenant_slug = serializers.CharField(source='service.tenant.subdomain_slug', read_only=True)
    slot_date = serializers.DateField(source='slot.slot_date', read_only=True)
    slot_start_time = serializers.TimeField(source='slot.start_time', read_only=True)
    slot_end_time = serializers.TimeField(source='slot.end_time', read_only=True)

    class Meta:
        model = Booking
        fields = (
            'id', 'tenant', 'customer', 'service', 'slot', 'status', 'total_amount', 'address',
            'created_at', 'updated_at', 'customer_name', 'customer_email', 'customer_phone',
            'service_name', 'service_description', 'service_category_name', 'service_base_price',
            'service_duration_mins', 'tenant_name', 'tenant_slug', 'slot_date', 'slot_start_time',
            'slot_end_time',
        )
        read_only_fields = (
            'tenant', 'customer', 'status', 'total_amount', 'customer_name', 'customer_email',
            'customer_phone', 'service_name', 'service_description', 'service_category_name',
            'service_base_price', 'service_duration_mins', 'tenant_name', 'tenant_slug',
            'slot_date', 'slot_start_time', 'slot_end_time',
        )
    
class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        exclude = ('razorpay_signature',)
        read_only_fields = ('tenant', 'amount', 'status', 'razorpay_order_id', 'transaction_id', 'paid_at')


class ReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = Review
        fields = '__all__'
        read_only_fields = ('tenant', 'customer')

    def validate_rating(self, value):
        if value < 1 or value > 5:
            raise serializers.ValidationError("Rating must be between 1 and 5.")
        return value

class SubscriptionPlanSerializer(serializers.ModelSerializer):
    class Meta:
        model = SubscriptionPlan
        fields = '__all__'

class TenantSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tenant
        fields = '__all__'

