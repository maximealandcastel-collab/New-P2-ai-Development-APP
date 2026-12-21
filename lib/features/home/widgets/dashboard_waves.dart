import 'dart:math' as math;
import 'package:flutter/material.dart';

class DashboardWaves extends CustomPainter {
  const DashboardWaves(this.accent, {this.heading = false});
  final Color accent;
  final bool heading;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = heading ? size.height : math.min(w * .45, 220.0);

    if (!heading) {
      // Soft continuous warm orange shaded layer across the full dashboard canvas
      final ambientWash = Paint()
        ..shader = LinearGradient(
          begin: Alignment.topRight,
          end: Alignment.bottomLeft,
          colors: [
            accent.withValues(alpha: .16),
            accent.withValues(alpha: .06),
            accent.withValues(alpha: .11),
            accent.withValues(alpha: .05),
          ],
          stops: const [0, .28, .68, 1],
        ).createShader(Rect.fromLTWH(0, 0, w, size.height));
      canvas.drawRect(Rect.fromLTWH(0, 0, w, size.height), ambientWash);
    }

    void wave(double y, double opacity, bool mirrored) {
      canvas.save();
      canvas.translate(mirrored ? w : 0, y);
      if (mirrored) canvas.scale(-1, 1);
      for (final back in [true, false]) {
        final path = Path()
          ..moveTo(w * (heading ? .55 : .08), h)
          ..cubicTo(
            w * .74,
            h * .91,
            w * .77,
            h * (back ? -.18 : .28),
            w,
            -h * .08,
          )
          ..lineTo(w, h)
          ..close();
        final paint = Paint()
          ..shader = LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              accent.withValues(alpha: opacity * (back ? .4 : 1)),
              accent.withValues(alpha: 0),
            ],
            stops: const [0, .92],
          ).createShader(Rect.fromLTWH(0, 0, w, h));
        canvas.drawPath(path, paint);
      }
      canvas.restore();
    }

    if (heading) {
      wave(0, .86, false);
    } else {
      for (var i = 0; i * h * 1.9 < size.height; i++) {
        wave(i * h * 1.9, .24, i.isOdd);
      }
    }
  }

  @override
  bool shouldRepaint(DashboardWaves old) =>
      old.accent != accent || old.heading != heading;
}
