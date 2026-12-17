from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import *
from serveAdda.views import register_customer, register_host
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

# ViewSets ke liye Router initialize karein
router = DefaultRouter()
router.register(r'categories', CategoryViewSet, basename='category')
router.register(r'services', ServiceViewSet, basename='service')
router.register(r'slots', ServiceSlotViewSet, basename='slot')
router.register(r'bookings', BookingViewSet, basename='booking')
router.register(r'payments', PaymentViewSet, basename='payment')
router.register(r'reviews', ReviewViewSet, basename='review')
router.register(r'tenants', TenantViewSet, basename='tenant')
router.register(r'plans', SubscriptionPlanViewSet, basename='plan')


urlpatterns = [
    # Auth Routes
    path('auth/register/', RegisterView.as_view(), name='register'),
    # path('auth/login/', TokenObtainPairView.as_view(), name='login'),
    path('auth/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('auth/login/', CustomLoginView.as_view(), name='login'),
    

    path('register/customer/', register_customer, name='register-customer'),
    path('register/host/', register_host, name='register-host'),
    # API Routes (CRUD for Categories & Services)
    path('', include(router.urls)),
    
]

