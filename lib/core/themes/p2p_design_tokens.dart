import 'package:pler_to_pler_app/core/themes/enterprise_gym_theme.dart';
import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';

/// Presentation-only constants for the P2P visual system.
///
/// These tokens intentionally contain no navigation, state, data, or business
/// rules. Feature screens can adopt them incrementally without changing their
/// behavior.
class P2PColors {
  P2PColors._();

  static const orange = Color(0xFFFD7B00);
  static const orangeDeep = Color(0xFFFF5A12);
  static const charcoal = Color(0xFF171820);
  static const secondaryText = Color(0xFF727580);
  static const tertiaryText = Color(0xFF9A9CA5);
  static const canvas = Color(0xFFF2F3F7);
  static const warmCanvas = Color(0xFFF6F5F8);
  static const surface = Color(0xFFFFFFFF);
  static const softSurface = Color(0xFFF7F8FB);
  static const border = Color(0xFFE6E8F0);
  static const divider = Color(0xFFEAECF2);
  static const success = Color(0xFF258A4B);
  static const warning = Color(0xFFBE6900);
  static const error = Color(0xFFD84747);
}

class P2PSpacing {
  P2PSpacing._();

  static const double xxs = 4;
  static const double xs = 8;
  static const double sm = 12;
  static const double md = 16;
  static const double lg = 20;
  static const double xl = 24;
  static const double screen = 20;
  static const double section = 24;
}

/// Caps visual growth on large phones while preserving the same layout tree.
/// This applies only to .sp presentation sizes; the platform accessibility
/// text scale remains a separate MediaQuery concern.
class P2PResponsive {
  P2PResponsive._();

  static const double maxContentWidth = 440;

  static double textScale(double deviceScale) =>
      deviceScale.clamp(0.84, 1.05).toDouble();

  static double phoneFont(BuildContext context, double baseSize) =>
      baseSize * textScale(MediaQuery.sizeOf(context).width / 375);
}

class P2PRadius {
  P2PRadius._();

  static const double control = 14;
  static const double card = 18;
  static const double sheet = 24;
  static const double pill = 999;
}

class P2PMotion {
  P2PMotion._();

  static const fast = Duration(milliseconds: 180);
  static const standard = Duration(milliseconds: 220);
  static const curve = Curves.easeOutCubic;
}

class P2PShadows {
  P2PShadows._();

  // A narrow contact shadow for repeated cards, softer than the final review.
  static const card = <BoxShadow>[
    BoxShadow(color: Color(0x18000000), blurRadius: 10, offset: Offset(0, 4)),
    BoxShadow(color: Color(0x38000000), spreadRadius: 0.6, offset: Offset(0, 0.5)),
  ];

  static const edge = Color(0x33000000);
  static const ambient = Color(0x40000000);

  static const floating = <BoxShadow>[
    BoxShadow(
      color: Color(0x1011131A),
      blurRadius: 18,
      offset: Offset(0, 6),
    ),
  ];
}

class P2PGradients {
  P2PGradients._();

  static const sheet = LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [Color(0xFFFFFFFF), Color(0xFFF0EDF5)],
  );

  static const primary = LinearGradient(
    begin: Alignment.centerLeft,
    end: Alignment.centerRight,
    colors: P2PAccentPill.colors,
  );
}

/// Restrained flagship treatment for selected orange controls.
class P2PAccentPill {
  P2PAccentPill._();

  /// Keep distinct tenant palettes while refining any orange action surface.
  static bool get appliesToCurrentBrand {
    final brand = TenantBrandService.to.activeBrand;
    return brand == null;
  }

  static const colors = <Color>[
    Color(0xFF28180E),
    Color(0xFF8C4216),
    Color(0xFFE67420),
  ];
  // Includes pale peach button fills, but excludes neutral, red and gold
  // surfaces. Transparent buttons are often layered over another control.
  static bool isOrangeFill(Color color) {
    if (color.a < .025) return false;
    final hsv = HSVColor.fromColor(color);
    return hsv.hue >= 13 && hsv.hue <= 38 &&
        hsv.saturation >= .05 && hsv.value >= .52;
  }

  /// Theme layer for Material actions. Ink uses the button's own Material,
  /// preserving its tap target, custom shape and pressed/focus overlays.
  static Widget buttonLayer(BuildContext context, Set<WidgetState> states, Widget? child) {
    final control = context.widget;
    final content = child ?? const SizedBox.shrink();
    if (control is! ButtonStyleButton || states.contains(WidgetState.disabled)) {
      return content;
    }
    final fill = control.style?.backgroundColor?.resolve(states);
    final primary = Theme.of(context).colorScheme.primary;
    if (fill == null) {
      if (control is! ElevatedButton && control is! FilledButton) return content;
    } else if (!isOrangeFill(fill) && (fill != primary || fill.a == 0)) {
      return content;
    }
    final tenant = Theme.of(context).extension<EnterpriseGymTheme>() ??
        TenantBrandService.to.activeBrand?.theme;
    final foreground = tenant?.textOnGradient ?? Colors.white;
    final edge = BorderSide(color: tenant?.borderTint ?? borderColor, width: .8);
    return Builder(builder: (inner) {
      final shape = inner.findAncestorWidgetOfExactType<Material>()?.shape;
      return Ink(
        decoration: ShapeDecoration(
          shape: shape is OutlinedBorder ? shape.copyWith(side: edge) : StadiumBorder(side: edge),
          gradient: tenant?.ctaGradient ?? P2PGradients.primary,
        ),
        child: IconTheme.merge(
          data: IconThemeData(color: foreground),
          child: DefaultTextStyle.merge(style: TextStyle(color: foreground), child: content),
        ),
      );
    });
  }

  static const borderColor = Color(0xFFF59A4B);
  static const glow = <BoxShadow>[
    BoxShadow(
      color: Color(0x40F07D24),
      blurRadius: 14,
      offset: Offset(0, 4),
    ),
    BoxShadow(
      color: Color(0x14000000),
      blurRadius: 6,
      offset: Offset(0, 2),
    ),
  ];

  static BoxDecoration decoration({required double radius, bool circular = false}) {
    final brand = TenantBrandService.to.activeBrand;
    if (brand != null) {
      return BoxDecoration(
        shape: circular ? BoxShape.circle : BoxShape.rectangle,
        borderRadius: circular ? null : BorderRadius.circular(radius),
        gradient: brand.theme.ctaGradient,
        border: Border.all(color: brand.theme.borderTint, width: .9),
      );
    }
    return BoxDecoration(
      shape: circular ? BoxShape.circle : BoxShape.rectangle,
      borderRadius: circular ? null : BorderRadius.circular(radius),
      gradient: const LinearGradient(
        begin: Alignment.centerLeft,
        end: Alignment.centerRight,
        colors: colors,
      ),
      border: Border.all(color: borderColor, width: 1.0),
      boxShadow: glow,
    );
  }
}

/// Shared frosted pearl-glass surface treatments used universally across
/// navigation chrome, segmented pills, orbs, and elevated glass cards.
class P2PGlass {
  P2PGlass._();

  static LinearGradient warmSurface(BuildContext context, {double tint = .12}) {
    final accent = Theme.of(context).colorScheme.primary;
    return LinearGradient(
      begin: Alignment.topLeft,
      end: Alignment.bottomRight,
      colors: [
        Colors.white,
        Color.lerp(Colors.white, accent, tint * .25)!,
        Color.lerp(Colors.white, accent, tint)!,
      ],
    );
  }

  static BoxDecoration reportCard(
    BuildContext context,
    double radius, {
    double tint = .06,
  }) {
    return BoxDecoration(
      gradient: warmSurface(context, tint: tint),
      borderRadius: BorderRadius.circular(radius),
      border: Border.all(color: P2PShadows.edge.withValues(alpha: .12)),
      boxShadow: P2PShadows.card,
    );
  }

  static BoxDecoration resultCard(
    BuildContext context,
    double radius, {
    bool selected = false,
  }) {
    return choice(context, radius, selected: selected).copyWith(
      boxShadow: const [
        BoxShadow(color: Color(0x38000000), blurRadius: 10, offset: Offset(0, 5)),
        BoxShadow(color: Color(0xE6000000), spreadRadius: 1, offset: Offset(0, 0.5)),
      ],
    );
  }

  static BoxDecoration choice(BuildContext context, double radius, {bool selected = false}) {
    final accent = Theme.of(context).colorScheme.primary;
    return BoxDecoration(
      gradient: warmSurface(context, tint: selected ? .32 : .15),
      borderRadius: BorderRadius.circular(radius),
      border: Border.all(color: accent.withValues(alpha: selected ? 1 : .22)),
      boxShadow: const [
        BoxShadow(color: Color(0x0C402614), blurRadius: 10, offset: Offset(0, 3)),
      ],
    );
  }

  static BoxDecoration pill({double radius = 999}) => BoxDecoration(
        borderRadius: BorderRadius.circular(radius),
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Colors.white.withValues(alpha: 0.82),
            const Color(0xFFECEEF4).withValues(alpha: 0.72),
          ],
        ),
        border: Border.all(
          color: Colors.white.withValues(alpha: 0.92),
          width: 1.2,
        ),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF141826).withValues(alpha: 0.06),
            blurRadius: 18,
            offset: const Offset(0, 6),
          ),
          BoxShadow(
            color: Colors.white.withValues(alpha: 0.6),
            blurRadius: 6,
            offset: const Offset(0, -1),
          ),
        ],
      );

  static BoxDecoration orb() => BoxDecoration(
        shape: BoxShape.circle,
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Colors.white.withValues(alpha: 0.88),
            const Color(0xFFECEEF4).withValues(alpha: 0.76),
          ],
        ),
        border: Border.all(
          color: Colors.white.withValues(alpha: 0.95),
          width: 1.2,
        ),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF141826).withValues(alpha: 0.07),
            blurRadius: 14,
            offset: const Offset(0, 4),
          ),
        ],
      );
}
