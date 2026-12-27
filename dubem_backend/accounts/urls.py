from django.urls import path
from . import views

urlpatterns = [
    path("signup/", views.SignupView.as_view()),
    path("login/", views.LoginView.as_view()),
    path("google/", views.GoogleLoginView.as_view()),
    path("logout/", views.LogoutView.as_view()),
    path("me/", views.MeView.as_view()),
    path("verify/", views.VerifyView.as_view()),
    path("resend/", views.ResendView.as_view()),
    path("profile-cv/", views.ProfileCVView.as_view()),
    path("profile-cv/file/", views.ProfileCVFileView.as_view()),
    path("password-reset/", views.PasswordResetView.as_view()),
    path("password-reset/confirm/", views.PasswordResetConfirmView.as_view()),
    path("password-change/", views.ChangePasswordView.as_view()),
]
