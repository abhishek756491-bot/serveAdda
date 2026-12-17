from django.contrib import admin
from .models import User, SubscriptionPlan, Tenant

class CustomUserAdmin(admin.ModelAdmin):
    def save_model(self, request, obj, form, change):
        if obj.password and not obj.password.startswith(('pbkdf2_', 'argon2', 'bcrypt', 'scrypt')):
            obj.set_password(obj.password)
        super().save_model(request, obj, form, change)

admin.site.register(User, CustomUserAdmin)
admin.site.register(SubscriptionPlan)
admin.site.register(Tenant)