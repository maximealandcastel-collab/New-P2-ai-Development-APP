import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/features/authentication/presentation/controllers/login_controller.dart';

/// Match the session check used by the splash screen, including after logout.
bool get canBrowseDirectory =>
    Get.isRegistered<LoginController>() && LoginController.to.isLoggedIn();

class DirectoryAccess extends GetMiddleware {
  DirectoryAccess(this.loginRoute);
  final String loginRoute;

  @override
  RouteSettings? redirect(String? route) =>
      canBrowseDirectory ? null : RouteSettings(name: loginRoute);
}
