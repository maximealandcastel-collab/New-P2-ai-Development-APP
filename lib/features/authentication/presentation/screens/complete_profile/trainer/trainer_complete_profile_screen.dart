import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:pler_to_pler_app/features/profile/presentation/widgets/trainer_body_stats.dart';
import 'package:pler_to_pler_app/features/authentication/presentation/screens/widgets/onboarding_intro.dart';
import 'package:pler_to_pler_app/features/authentication/presentation/screens/widgets/onboarding_quote.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/extensions/app_extension.dart';
import 'package:pler_to_pler_app/core/helpers/helper_data.dart';
import 'package:pler_to_pler_app/features/authentication/presentation/controllers/profile_complete_controller.dart';

part 'children/bio_page.dart';
part 'children/certifications_page.dart';
part 'children/speciality_page.dart';
part 'children/trainer_tags_page.dart';
part 'children/subscription_price_page.dart';

const _orange = Color(0xFFFF6833),
    _ink = Color(0xff111827),
    _gray = Color(0xff697386);
const _label = TextStyle(
  color: _gray,
  fontSize: 12,
  fontWeight: FontWeight.w700,
  letterSpacing: 1.2,
);
InputDecoration _field(String hint, {Widget? suffix, String? prefix}) {
  OutlineInputBorder edge(Color color) => OutlineInputBorder(
    borderRadius: BorderRadius.circular(17),
    borderSide: BorderSide(color: color, width: 1.4),
  );
  return InputDecoration(
    hintText: hint,
    hintMaxLines: 4,
    hintStyle: const TextStyle(
      color: _gray,
      fontWeight: FontWeight.w400,
      fontSize: 15,
    ),
    filled: true,
    fillColor: Colors.white,
    contentPadding: const EdgeInsets.all(17),
    suffixIcon: suffix,
    prefixText: prefix,
    enabledBorder: edge(const Color(0xffe5e7eb)),
    focusedBorder: edge(_orange),
    border: edge(_gray),
  );
}

class TrainerCompleteProfileScreen extends StatefulWidget {
  const TrainerCompleteProfileScreen({super.key, this.onPreviewEnd});
  final VoidCallback? onPreviewEnd;
  @override
  State<TrainerCompleteProfileScreen> createState() => _TrainerState();
}

class _TrainerState extends State<TrainerCompleteProfileScreen> {
  @override
  void initState() {
    super.initState();
    if (widget.onPreviewEnd == null) {
      ProfileCompleteController.to.prefillTrainerNames();
      stats = ProfileCompleteController.to.initialTrainerStats();
    } else {
      stats = TrainerBodyStats();
    }
  }

  late final TrainerBodyStats stats;

  static const steps = [
    (
      'TRAINER SIGN UP',
      'Welcome, coach',
      'Introduce yourself to future clients. Tell them who you train and what a session with you is like.',
    ),
    (
      'BODY STATS',
      'Your Physical\nProfile',
      'Add your measurements to track your own progress alongside your coaching work.',
    ),
    (
      'CREDENTIALS',
      'What are your certifications?',
      'Add each credential you hold. Include the organization and certification name.',
    ),
    (
      'YOUR SPECIALTY',
      'Who do you coach?',
      'Choose your main specialty, then pick up to five tags that describe how you train clients.',
    ),
    (
      'YOUR PLAN',
      'Set your monthly price',
      'Choose a monthly subscription price for your premium plan. This is separate from one-on-one session fees.',
    ),
  ];
  int step = 0;
  final certs = <String>[], tags = <String>[];
  final cert = TextEditingController(), tag = TextEditingController();
  String? error;
  @override
  void dispose() {
    cert.dispose();
    tag.dispose();
    super.dispose();
  }

  void go(int target) {
    FocusScope.of(context).unfocus();
    setState(() {
      step = target;
      error = null;
    });
  }

  void remove(List<String> list, String item) => setState(() {
    list.remove(item);
    error = null;
  });
  void toggle(String tag) => setState(() {
    if (!tags.remove(tag) && tags.length < 5) tags.add(tag);
    error = null;
  });
  void select(TextEditingController field, String value) => setState(() {
    field.text = value;
    error = null;
  });
  void add(bool credential) {
    final input = credential ? cert : tag;
    final values = credential ? certs : tags;
    final text = input.text.trim();
    setState(() {
      error = null;
      if (text.isEmpty) return;
      if (!credential && values.length >= 5) {
        error = 'Remove a tag before adding another.';
        return;
      }
      if (!values.any((v) => v.toLowerCase() == text.toLowerCase()))
        values.add(text);
      input.clear();
    });
  }

  void advance(ProfileCompleteController c) {
    if (c.trainerState.isLoading) return;
    if (step == 2) add(true);
    if (step == 3) add(false);
    if (widget.onPreviewEnd == null) {
      if (error != null && step == 3 && tag.text.trim().isNotEmpty) return;
      if (step == 1 && stats.gender == null) {
        setState(() => error = 'Choose a gender or select “Prefer not to say”.');
        return;
      }
      c.setCertifications(List.of(certs));
      c.setTrainingStyleTags(List.of(tags));
      if (!(c.trainerFormKey.currentState?.validate() ?? false)) return;
      if (step == 2 && certs.isEmpty) {
        setState(() => error = 'Add at least one certification.');
        return;
      }
      if (step == 3 && (c.specialityController.text.isEmpty || tags.isEmpty)) {
        setState(
          () => error = 'Select one specialty and at least one coaching tag.',
        );
        return;
      }
    }
    if (step < steps.length - 1) {
      go(step + 1);
      return;
    }
    if (widget.onPreviewEnd != null) {
      widget.onPreviewEnd!();
      return;
    }
    for (var i = 0; i < 5; i++) {
      if (!c.isTrainerTextStepValid(i) || !c.validateTrainerStep(i)) {
        go([0, 2, 3, 3, 4][i]);
        return;
      }
    }
    c.registerTrainer(stats);
  }

  @override
  Widget build(BuildContext context) {
    final c = ProfileCompleteController.of(context);
    final info = steps[step];
    final last = step == steps.length - 1;
    return Obx(() {
      final busy = c.trainerState.isLoading;
      return PopScope(
        canPop: step == 0,
        onPopInvokedWithResult: (popped, _) {
          if (!popped && !busy && step > 0) go(step - 1);
        },
        child: PearlScaffold(
          backgroundColor: const Color(0xfff5f5f7),
          body: SafeArea(
            child: Align(
              alignment: Alignment.topCenter,
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 560),
                child: SingleChildScrollView(
                  key: ValueKey(step),
                  padding: const EdgeInsets.fromLTRB(22, 8, 22, 32),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          if (step > 0 || Navigator.canPop(context))
                            IconButton(
                              tooltip: 'Back',
                              icon: const Icon(Icons.arrow_back, color: _gray),
                              onPressed: busy
                                  ? null
                                  : () {
                                      if (step > 0) {
                                        go(step - 1);
                                      } else {
                                        Navigator.maybePop(context);
                                      }
                                    },
                            )
                          else
                            const SizedBox(height: 48),
                          Text(
                            'Step ${step + 1} of ${steps.length}',
                            style: const TextStyle(
                              color: _gray,
                              fontSize: 14,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      LinearProgressIndicator(
                        value: (step + 1) / steps.length,
                        color: _orange,
                        backgroundColor: const Color(0xffe7e8ec),
                        borderRadius: BorderRadius.circular(4),
                      ),
                      const SizedBox(height: 30),
                      Text(info.$1, style: _label.copyWith(color: _orange)),
                      const SizedBox(height: 12),
                      Text(
                        info.$2,
                        style: const TextStyle(
                          fontSize: 30,
                          height: 1.13,
                          color: _ink,
                          fontWeight: FontWeight.w800,
                          letterSpacing: -.65,
                        ),
                      ),
                      const SizedBox(height: 14),
                      OnboardingIntro(
                        info.$3,
                        style: const TextStyle(
                          fontSize: 16,
                          height: 1.45,
                          color: _gray,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      const SizedBox(height: 30),
                      IgnorePointer(
                        ignoring: busy,
                        child: Form(
                          key: c.trainerFormKey,
                          child: switch (step) {
                            0 => _intro(c),
                            1 => TrainerBodyFields(
                              stats: stats,
                              onChanged: () => setState(() => error = null),
                            ),
                            2 => _entries(this, true),
                            3 => _specialty(this, c),
                            _ => _price(c, certs, tags),
                          },
                        ),
                      ),
                      if (error != null)
                        Text(error!, style: const TextStyle(color: Colors.red)),
                      const SizedBox(height: 28),
                      FilledButton.icon(
                        onPressed: busy ? null : () => advance(c),
                        style: FilledButton.styleFrom(
                          backgroundColor: _orange,
                          foregroundColor: Colors.white,
                          minimumSize: const Size(0, 56),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(18),
                          ),
                        ),
                        iconAlignment: IconAlignment.end,
                        icon: busy
                            ? const SizedBox.square(
                                dimension: 19,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                ),
                              )
                            : const Icon(Icons.arrow_forward_rounded),
                        label: Text(
                          last
                              ? (widget.onPreviewEnd == null
                                    ? 'Finish profile'
                                    : 'Finish preview')
                              : 'Continue',
                          style: const TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                      const OnboardingQuote(trainer: true),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      );
    });
  }
}
