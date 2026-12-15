import 'profile_created_screen.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import '../controllers/profile_complete_controller.dart';
import 'complete_profile/trainer/trainer_complete_profile_screen.dart';
import 'complete_profile/user/user_complete_profile_screen.dart';
import 'member_signup/member_signup_screen.dart';

/// A UI shortcut only. Never use this value for authentication or entitlement.
class OnboardingPreview extends StatefulWidget {
  const OnboardingPreview({super.key});

  static const _code = String.fromEnvironment(
    'ONBOARDING_PREVIEW_CODE',
    defaultValue: '19043526',
  );
  static bool matches(String value) =>
      _code.isNotEmpty && value.trim() == _code;

  @override
  State<OnboardingPreview> createState() => _OnboardingPreviewState();
}

class _OnboardingPreviewState extends State<OnboardingPreview> {
  bool trainer = false;
  int revision = 0;

  void start(bool role) {
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() {
      trainer = role;
      revision++;
    });
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    resizeToAvoidBottomInset: false,
    body: SafeArea(
      bottom: false,
      child: Column(
        children: [
          Material(
            color: const Color(0xff201d1b),
            child: Row(
              children: [
                const SizedBox(width: 12),
                const Icon(
                  Icons.visibility_outlined,
                  color: Colors.orange,
                  size: 18,
                ),
                const SizedBox(width: 5),
                const Flexible(
                  child: Text(
                    'Preview',
                    style: TextStyle(color: Colors.white, fontSize: 12),
                  ),
                ),
                for (final role in [false, true])
                  Expanded(
                    child: TextButton(
                      style: TextButton.styleFrom(
                        backgroundColor: trainer == role
                            ? const Color(0xffaa4600)
                            : Colors.transparent,
                        foregroundColor: Colors.white,
                        padding: EdgeInsets.zero,
                      ),
                      onPressed: () => start(role),
                      child: Text(
                        role ? 'Trainer' : 'User',
                        style: const TextStyle(fontSize: 13),
                      ),
                    ),
                  ),
                IconButton(
                  tooltip: 'Restart preview',
                  color: Colors.white,
                  icon: const Icon(Icons.refresh),
                  onPressed: () => start(trainer),
                ),
                IconButton(
                  tooltip: 'Return to paywall',
                  color: Colors.white,
                  icon: const Icon(Icons.close),
                  onPressed: () => Navigator.of(context).pop(),
                ),
              ],
            ),
          ),
          Expanded(
            child: _Draft(
              key: ValueKey(revision),
              trainer: trainer,
              finish: () => start(!trainer),
            ),
          ),
        ],
      ),
    ),
  );
}

class _Draft extends StatefulWidget {
  const _Draft({super.key, required this.trainer, required this.finish});
  final bool trainer;
  final VoidCallback finish;

  @override
  State<_Draft> createState() => _DraftState();
}

class _DraftState extends State<_Draft> {
  final draft = ProfileCompleteController(
    authService: Get.find(),
    profileService: Get.find(),
  );
  bool profile = false;
  bool created = false;

  void showCreated() {
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() => created = true);
  }

  @override
  void dispose() {
    draft.onClose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => PreviewProfileScope(
    draft: draft,
    child: created
        ? ProfileCreatedScreen(
            trainer: widget.trainer,
            firstName: widget.trainer
                ? draft.trainerFirstName.text
                : draft.preferredNameController.text,
            preview: true,
            onContinue: widget.finish,
          )
        : widget.trainer
        ? TrainerCompleteProfileScreen(onPreviewEnd: showCreated)
        : profile
        ? UserCompleteProfileScreen(onPreviewEnd: showCreated)
        : MemberSignupScreen(
            onPreviewContinue: (answers) {
              draft.applyMemberDraft(answers);
              setState(() => profile = true);
            },
          ),
  );
}
