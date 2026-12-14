import threading

from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string


def send_templated_email(subject, template_name, context, recipients):
    if not recipients:
        return 0

    html_content = render_to_string(template_name, context)
    email = EmailMultiAlternatives(
        subject=subject,
        body=html_content,
        to=recipients,
    )
    email.content_subtype = "html"
    return email.send(fail_silently=False)


def send_templated_email_async(subject, template_name, context, recipients):
    threading.Thread(
        target=send_templated_email,
        args=(subject, template_name, context, recipients),
        daemon=True,
    ).start()