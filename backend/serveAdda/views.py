from rest_framework import generics, viewsets
from rest_framework.permissions import AllowAny, IsAuthenticated
from django.contrib.auth import get_user_model
from .models import Category, Service
from .serializers import (
    UserRegistrationSerializer, 
    CategorySerializer, 
    ServiceSerializer
)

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