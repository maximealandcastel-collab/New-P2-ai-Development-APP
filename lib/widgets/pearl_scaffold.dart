import 'package:flutter/material.dart';

enum PearlArc { upperRight, middleLeft, lowerRight, lowerLeft, cardLeft, middleRight }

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
        painter: PearlWaves(accent),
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
    PearlArc? arc,
    PearlArc? secondaryArc,
    required Widget body,
  }) : super(body: PearlBody(arc: arc, secondaryArc: secondaryArc, child: body));
}

class PearlBody extends StatelessWidget {
  const PearlBody({super.key, this.arc, this.secondaryArc, required this.child});

  final PearlArc? arc;
  final PearlArc? secondaryArc;

  final Widget child;

  @override
  Widget build(BuildContext context) {
    // Keep each route's accent stable across rebuilds and keyboard changes.
    final name = ModalRoute.settingsOf(context)?.name ?? '';
    final routeIndex = name.codeUnits.fold<int>(0, (sum, unit) => sum + unit);
    final placement = arc ?? PearlArc.values[routeIndex % 4];
    return Stack(
      fit: StackFit.passthrough,
      children: [
        SizedBox.expand(
          child: IgnorePointer(
            child: RepaintBoundary(
              child: CustomPaint(
                painter: PearlWaves(
                  Theme.of(context).colorScheme.primary,
                  arc: placement,
                  secondaryArc: secondaryArc,
                ),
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
  const PearlWaves(this.accent, {this.arc = PearlArc.upperRight, this.secondaryArc});
  final Color accent;
  final PearlArc arc;
  final PearlArc? secondaryArc;
  @override
  void paint(Canvas canvas, Size size) {
    // Match the platform header at every point along the top edge.
    const background = LinearGradient(
      begin: Alignment.topCenter,
      end: Alignment.bottomCenter,
      colors: [
        Colors.white,
        Color(0xFFF9F8FB),
        Color(0xFFE6E4EE),
        Color(0xFFCAC8D6),
      ],
      stops: [0, .22, .68, 1],
    );
    final bounds = Offset.zero & size;
    canvas.drawRect(bounds, Paint()..shader = background.createShader(bounds));
    _paintArc(canvas, size, arc);
    final second = secondaryArc;
    if (second != null && second != arc) _paintArc(canvas, size, second);
  }

  void _paintArc(Canvas canvas, Size size, PearlArc arc) {
    final w = size.width, h = size.height;
    final bounds = Offset.zero & size;
    final left = arc == PearlArc.middleLeft || arc == PearlArc.lowerLeft || arc == PearlArc.cardLeft;
    final y = switch (arc) {
      PearlArc.upperRight => .14,
      PearlArc.middleRight => .48,
      PearlArc.middleLeft => .42,
      PearlArc.lowerRight => .74,
      PearlArc.lowerLeft => .65,
      PearlArc.cardLeft => .53,
    };
    final depth = (w * .26).clamp(0.0, h * .16).toDouble();
    canvas.save();
    canvas.clipRect(bounds);
    if (left) {
      canvas.translate(w, 0);
      canvas.scale(-1, 1);
    }
    if (arc == PearlArc.cardLeft) {
      canvas.translate(0, h * y * 2);
      canvas.scale(1, -1);
    }
    final path = Path()
      ..moveTo(w * .48, h * y + depth)
      ..quadraticBezierTo(w * .8, h * y - depth * .24, w * 1.1, h * y);
    for (final blur in const [18.0, 5.0, 0.0]) {
      final tint = blur == 0
          ? Color.lerp(accent, Colors.white, .58)!.withValues(alpha: .78)
          : accent.withValues(alpha: .14);
      final paint = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = blur + .85
        ..shader = LinearGradient(
          colors: [tint.withValues(alpha: 0), tint],
          stops: const [.48, .88],
        ).createShader(bounds);
      if (blur > 0) paint.maskFilter = MaskFilter.blur(BlurStyle.normal, blur);
      canvas.drawPath(path, paint);
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(PearlWaves old) =>
      old.accent != accent || old.arc != arc || old.secondaryArc != secondaryArc;
}
