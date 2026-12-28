import 'package:pler_to_pler_app/features/user/trainer/presentation/screens/user_trainer_screen.dart';
import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:pler_to_pler_app/features/gyms/presentation/screens/gym_application_screen.dart';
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

enum _Role {
  user('User'),
  trainer('Trainer'),
  gym('Gym'),
  coach('My Coach');

  const _Role(this.label);
  final String label;
}

class _OnboardingPreviewState extends State<OnboardingPreview> {
  var current = _Role.user;
  int revision = 0;

  void start(_Role role) {
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() {
      current = role;
      revision++;
    });
  }

  @override
  Widget build(BuildContext context) => PearlScaffold(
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
                if (MediaQuery.sizeOf(context).width >= 480 &&
                    MediaQuery.textScalerOf(context).scale(12) <= 15)
                  const Padding(
                    padding: EdgeInsets.symmetric(horizontal: 5),
                    child: Text(
                      'Preview',
                      style: TextStyle(color: Colors.white, fontSize: 12),
                    ),
                  ),
                for (final role in _Role.values)
                  Expanded(
                    child: TextButton(
                      style: TextButton.styleFrom(
                        backgroundColor: current == role
                            ? const Color(0xffaa4600)
                            : Colors.transparent,
                        foregroundColor: Colors.white,
                        padding: EdgeInsets.zero,
                      ),
                      onPressed: () => start(role),
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Text(
                          role.label,
                          maxLines: 1,
                          style: const TextStyle(fontSize: 13),
                        ),
                      ),
                    ),
                  ),
                IconButton(
                  tooltip: 'Restart preview',
                  color: Colors.white,
                  icon: const Icon(Icons.refresh),
                  onPressed: () => start(current),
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
            child: current == _Role.coach
                ? SubscriberCoachPreview(key: ValueKey(revision))
                : current == _Role.gym
                ? GymApplicationScreen(
                    key: ValueKey(revision),
                    onPreviewEnd: () => start(_Role.user),
                  )
                : _Draft(
                    key: ValueKey(revision),
                    trainer: current == _Role.trainer,
                    finish: () => start(
                      current == _Role.user ? _Role.coach : _Role.gym,
                    ),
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
