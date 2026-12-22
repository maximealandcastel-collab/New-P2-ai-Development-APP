import 'package:flutter/material.dart';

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
  const PearlWaves(this.accent, {this.panel = false});
  final Color accent;
  final bool panel;
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, h = size.height;
    if (!panel) {
      canvas.drawRect(
        Offset.zero & size,
        Paint()
          ..shader = const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [Color(0xfffffbf9), Color(0xffe6e4ee), Color(0xffcac8d6)],
          ).createShader(Offset.zero & size),
      );
    }
    final path = Path()
      ..moveTo(w * .38, panel ? h * 1.1 : w * .44)
      ..quadraticBezierTo(
        w * .76,
        panel ? h * .84 : -w * .1,
        w * 1.15,
        panel ? h * .8 : w * .1,
      );
    for (final blur in [28.0, 8.0, 0.0]) {
      final paint = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = blur + 1
        ..color = blur == 0 ? Colors.white70 : accent.withValues(alpha: .21);
      if (blur > 0) paint.maskFilter = MaskFilter.blur(BlurStyle.normal, blur);
      canvas.drawPath(path, paint);
    }
  }

  @override
  bool shouldRepaint(PearlWaves old) =>
      old.accent != accent || old.panel != panel;
}
