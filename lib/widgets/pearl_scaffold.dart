import 'package:flutter/material.dart';

/// Blend the white platform header into the full sign-in viewport.
class SignInScaffold extends StatelessWidget {
  const SignInScaffold({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final accent = Theme.of(context).colorScheme.primary;
    return Scaffold(
      backgroundColor: Colors.white,
      body: CustomPaint(
        painter: PearlWaves(accent, signIn: true),
        child: SizedBox.expand(child: SafeArea(bottom: false, child: child)),
      ),
    );
  }
}

/// The History surface for ordinary pages. Keep each screen's own scaffold
/// controls, keyboard insets, and scroll constraints.
class PearlScaffold extends Scaffold {
  PearlScaffold({
    super.key,
    super.appBar,
    super.backgroundColor,
    super.bottomNavigationBar,
    super.floatingActionButton,
    super.endDrawer,
    super.extendBody,
    super.extendBodyBehindAppBar,
    super.resizeToAvoidBottomInset,
    required Widget body,
  }) : super(body: PearlBody(child: body));
}

class PearlBody extends StatelessWidget {
  const PearlBody({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Stack(
      fit: StackFit.passthrough,
      children: [
        SizedBox.expand(
          child: IgnorePointer(
            child: RepaintBoundary(
              child: CustomPaint(
                painter: PearlWaves(Theme.of(context).colorScheme.primary),
              ),
            ),
          ),
        ),
        child,
      ],
    );
  }
}

class PearlWaves extends CustomPainter {
  const PearlWaves(this.accent, {this.panel = false, this.signIn = false});
  final Color accent;
  final bool panel;
  final bool signIn;
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, h = size.height;
    if (!panel) {
      final background = signIn
          ? const LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [
                Colors.white,
                Color(0xFFF9F8FB),
                Color(0xFFE6E4EE),
                Color(0xFFCAC8D6),
              ],
              stops: [0, .22, .68, 1],
            )
          : const LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [Color(0xfffffbf9), Color(0xffe6e4ee), Color(0xffcac8d6)],
            );
      final bounds = Offset.zero & size;
      canvas.drawRect(bounds, Paint()..shader = background.createShader(bounds));
    }
    final offset = signIn ? h * .09 : 0.0;
    final path = Path()
      ..moveTo(w * .38, panel ? h * 1.1 : offset + w * .44)
      ..quadraticBezierTo(
        w * .76,
        panel ? h * .84 : offset - w * .1,
        w * 1.15,
        panel ? h * .8 : offset + w * .1,
      );
    for (final blur in [28.0, 8.0, 0.0]) {
      final paint = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = blur + 1
        ..color = blur == 0 ? Colors.white70 : accent.withValues(alpha: .21);
      if (!panel) {
        final tint = blur == 0
            ? Color.lerp(accent, Colors.white, .62)!
            : accent.withValues(alpha: .26);
        paint.shader = LinearGradient(
          colors: [tint.withValues(alpha: 0), tint],
          stops: const [.38, .65],
        ).createShader(Offset.zero & size);
      }
      if (blur > 0) paint.maskFilter = MaskFilter.blur(BlurStyle.normal, blur);
      canvas.drawPath(path, paint);
    }
  }

  @override
  bool shouldRepaint(PearlWaves old) =>
      old.accent != accent || old.panel != panel || old.signIn != signIn;
}
