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

    class Meta:
        model = Service
        fields = '__all__'
        read_only_fields = ('tenant', 'tenant_name', 'tenant_slug')
    
from .models import Category, Service, ServiceSlot

class ServiceSlotSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceSlot
        fields = '__all__'
        read_only_fields = ('tenant',)

class BookingSerializer(serializers.ModelSerializer):
    class Meta:
        model = Booking
        fields = '__all__'
        read_only_fields = ('tenant', 'customer', 'status', 'total_amount')
    
class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = '__all__'
        read_only_fields = ('tenant', 'amount', 'status')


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

