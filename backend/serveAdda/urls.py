from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import *
from serveAdda.views import (
    register_customer,
    register_host,
    reviews_collection,
    superadmin_overview,
    superadmin_tenant_action,
    superadmin_user_action,
    superadmin_booking_action,
    superadmin_category_create,
    superadmin_category_detail,
    superadmin_review_delete,
    host_subscription,
    create_subscription_order,
    verify_subscription_payment,
    download_subscription_invoice_pdf,
    forgot_password_request,
    reset_password_confirm,
    booking_location_api,
    create_booking_payment_order,
    verify_booking_payment,
)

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
    path('reviews/', reviews_collection, name='reviews-collection'),
    path('superadmin/overview/', superadmin_overview, name='superadmin-overview'),
    path('superadmin/tenants/<int:tenant_id>/', superadmin_tenant_action, name='superadmin-tenant-action'),
    path('superadmin/users/<int:user_id>/', superadmin_user_action, name='superadmin-user-action'),
    path('superadmin/bookings/<int:booking_id>/', superadmin_booking_action, name='superadmin-booking-action'),
    path('superadmin/categories/', superadmin_category_create, name='superadmin-category-create'),
    path('superadmin/categories/<int:cat_id>/', superadmin_category_detail, name='superadmin-category-detail'),
    path('superadmin/reviews/<int:review_id>/', superadmin_review_delete, name='superadmin-review-delete'),
    path('auth/forgot-password/', forgot_password_request, name='forgot-password'),
    path('auth/reset-password/', reset_password_confirm, name='reset-password'),
    path('host/subscription/', host_subscription, name='host-subscription'),
    path('host/subscription/create-order/', create_subscription_order, name='sub-create-order'),
    path('host/subscription/verify-payment/', verify_subscription_payment, name='sub-verify-payment'),
    path('host/subscription/invoices/<int:invoice_id>/pdf/', download_subscription_invoice_pdf, name='sub-invoice-pdf'),
    path('bookings/<int:booking_id>/location/', booking_location_api, name='booking-location'),
    path('payments/create-order/', create_booking_payment_order, name='booking-payment-create-order'),
    path('payments/verify/', verify_booking_payment, name='booking-payment-verify'),

    path('register/customer/', register_customer, name='register-customer'),
    path('register/host/', register_host, name='register-host'),
    # API Routes (CRUD for Categories & Services)
    path('', include(router.urls)),
    
]

