import '../../../controllers/sign_up_controller.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/extensions/app_extension.dart';
import 'package:pler_to_pler_app/features/authentication/presentation/controllers/profile_complete_controller.dart';
import 'package:pler_to_pler_app/features/authentication/presentation/screens/complete_profile/user/children/gym_info_page.dart';
import 'package:pler_to_pler_app/features/authentication/presentation/screens/widgets/complete_profile_flow_screen.dart';

class UserCompleteProfileScreen extends StatefulWidget {
  const UserCompleteProfileScreen({super.key, this.onPreviewEnd});

  final VoidCallback? onPreviewEnd;

  @override
  State<UserCompleteProfileScreen> createState() => _UserProfileState();
}

class _UserProfileState extends State<UserCompleteProfileScreen> {
  bool prepared = false;
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (prepared) return;
    prepared = true;
    if (widget.onPreviewEnd == null) {
      final c = ProfileCompleteController.of(context);
      final draft = Get.isRegistered<SignUpController>()
          ? SignUpController.to.takeMemberDraft()
          : null;
      c.prepareMemberProfile(draft);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = ProfileCompleteController.of(context);
    return Obx(
      () => CompleteProfileFlowScreen(
        pages: const [GymInfoPage()],
        formKey: c.userFormKey,
        isLoading: c.userState.isLoading,
        onNextPressed: (_, __, ___) async {
          if (widget.onPreviewEnd != null) {
            widget.onPreviewEnd!();
            return;
          }
          if (!c.userState.isLoading &&
              (c.userFormKey.currentState?.validate() ?? false)) {
            await c.registerUser();
          }
        },
      ),
    );
  }
}
