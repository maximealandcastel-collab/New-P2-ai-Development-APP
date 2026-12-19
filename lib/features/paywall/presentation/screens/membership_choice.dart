import 'package:flutter/material.dart';

class MembershipChoice extends StatefulWidget {
  const MembershipChoice({
    super.key,
    required this.onContinue,
    this.startTrainer = false,
  });
  final ValueChanged<bool> onContinue;
  final bool startTrainer;
  @override
  State<MembershipChoice> createState() => _MembershipChoiceState();
}

class _MembershipChoiceState extends State<MembershipChoice> {
  late bool trainer = widget.startTrainer;
  static const ink = Color(0xff181e29), muted = Color(0xff596073);
  @override
  Widget build(BuildContext context) {
    final accent = Theme.of(context).colorScheme.primary;
    return Scaffold(
      backgroundColor: Colors.white,
      body: CustomPaint(
        painter: _Waves(accent),
        child: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(21, 20, 21, 40),
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 480),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Image.asset(
                          'assets/images/logo.png',
                          width: 43,
                          height: 43,
                        ),
                        Container(
                          width: 1,
                          height: 32,
                          color: accent,
                          margin: const EdgeInsets.symmetric(horizontal: 9),
                        ),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text.rich(
                                TextSpan(
                                  text: 'P2P ',
                                  children: [
                                    TextSpan(
                                      text: 'FitTech AI',
                                      style: TextStyle(color: accent),
                                    ),
                                  ],
                                ),
                                style: const TextStyle(
                                  color: ink,
                                  fontSize: 19,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              const SizedBox(height: 4),
                              const Text(
                                'POWERED BY P2P FITTECH AI',
                                style: TextStyle(
                                  fontSize: 8,
                                  letterSpacing: 1.5,
                                  fontWeight: FontWeight.w600,
                                  color: muted,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    SizedBox(
                      height: (MediaQuery.sizeOf(context).height * .073).clamp(
                        28.0,
                        68.0,
                      ),
                    ),
                    const Text(
                      'WELCOME TO P2P FITNESS',
                      style: TextStyle(
                        fontSize: 12,
                        letterSpacing: 2,
                        color: muted,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 13),
                    Text.rich(
                      TextSpan(
                        text: 'Get ',
                        children: [
                          TextSpan(
                            text: 'Started.',
                            style: TextStyle(
                              fontWeight: FontWeight.w700,
                              color: accent,
                            ),
                          ),
                        ],
                      ),
                      style: const TextStyle(
                        color: muted,
                        fontWeight: FontWeight.w300,
                        fontSize: 38,
                        letterSpacing: -1,
                      ),
                    ),
                    const SizedBox(height: 10),
                    const Text(
                      'Choose your account type to personalize your experience.',
                      style: TextStyle(color: muted, fontSize: 16, height: 1.4),
                    ),
                    const SizedBox(height: 38),
                    for (final role in [false, true]) ...[
                      option(role, accent),
                      const SizedBox(height: 22),
                    ],
                    const SizedBox(height: 22),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        onPressed: () => widget.onContinue(trainer),
                        style: ElevatedButton.styleFrom(
                          minimumSize: const Size(44, 54),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(18),
                          ),
                        ),
                        iconAlignment: IconAlignment.end,
                        icon: const Icon(Icons.arrow_forward_rounded),
                        label: const Text(
                          'Continue',
                          style: TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget option(bool role, Color accent) {
    final selected = role == trainer;
    final color = selected ? accent : muted;
    return Semantics(
      selected: selected,
      button: true,
      inMutuallyExclusiveGroup: true,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 160),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(
            width: 1.3,
            color: selected ? accent : const Color(0xffe6e8ec),
          ),
          boxShadow: [
            BoxShadow(
              color: (selected ? accent : ink).withValues(alpha: .08),
              offset: const Offset(0, 9),
              blurRadius: 17,
            ),
          ],
        ),
        child: Material(
          type: MaterialType.transparency,
          child: InkWell(
            borderRadius: BorderRadius.circular(18),
            onTap: () => setState(() => trainer = role),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 17, vertical: 21),
              child: Row(
                children: [
                  Container(
                    width: 54,
                    height: 56,
                    decoration: BoxDecoration(
                      color: color.withValues(alpha: .065),
                      borderRadius: BorderRadius.circular(15),
                    ),
                    child: Icon(
                      role ? Icons.fitness_center : Icons.person_outline,
                      size: 34,
                      color: color,
                    ),
                  ),
                  Container(
                    height: 56,
                    width: 1,
                    color: const Color(0xffd5d7dc),
                    margin: const EdgeInsets.symmetric(horizontal: 15),
                  ),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          role ? 'Trainer' : 'User',
                          style: const TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.w500,
                            color: ink,
                          ),
                        ),
                        const SizedBox(height: 5),
                        Text(
                          role
                              ? 'Manage clients, programs, and performance.'
                              : 'Track workouts, nutrition, and progress.',
                          style: const TextStyle(
                            color: muted,
                            fontSize: 14,
                            height: 1.32,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 6),
                  Icon(
                    selected
                        ? Icons.check_circle
                        : Icons.radio_button_unchecked,
                    color: selected ? accent : const Color(0xffc5c9d2),
                    size: 27,
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _Waves extends CustomPainter {
  const _Waves(this.color);
  final Color color;
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, h = size.height;
    for (final bottom in [false, true]) {
      final y = bottom ? h : 0.0;
      final path = bottom
          ? (Path()
              ..moveTo(0, y - 32)
              ..cubicTo(w * .35, y - 140, w * .6, y + 20, w, y - 158)
              ..lineTo(w, h)
              ..lineTo(0, h)
              ..close())
          : (Path()
              ..moveTo(w * .5, 121)
              ..cubicTo(w * .81, 118, w * .8, 56, w, 43)
              ..lineTo(w, 133)
              ..close());
      canvas.drawPath(
        path,
        Paint()
          ..shader = LinearGradient(
            begin: Alignment.topRight,
            end: Alignment.bottomCenter,
            colors: [
              color.withValues(alpha: bottom ? .32 : .87),
              color.withValues(alpha: 0),
            ],
          ).createShader(path.getBounds()),
      );
    }
  }

  @override
  bool shouldRepaint(_Waves oldDelegate) => oldDelegate.color != color;
}
