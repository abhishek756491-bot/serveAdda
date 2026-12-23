from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('serveAdda', '0009_remove_payment_razorpay_order_id_and_more'),
    ]

    operations = [
        migrations.AddField(
            model_name='payment',
            name='razorpay_order_id',
            field=models.CharField(blank=True, default='', max_length=120),
        ),
        migrations.AddField(
            model_name='payment',
            name='razorpay_signature',
            field=models.CharField(blank=True, default='', max_length=255),
        ),
        migrations.AlterField(
            model_name='payment',
            name='payment_method',
            field=models.CharField(
                choices=[('UPI', 'UPI'), ('CARD', 'Card'), ('CASH', 'Cash'), ('RAZORPAY', 'Razorpay')],
                default='UPI',
                max_length=20,
            ),
        ),
        migrations.AlterField(
            model_name='payment',
            name='paid_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AlterField(
            model_name='payment',
            name='status',
            field=models.CharField(
                choices=[('PENDING', 'Pending'), ('SUCCESS', 'Success'), ('FAILED', 'Failed')],
                default='PENDING',
                max_length=20,
            ),
        ),
    ]
