import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/core/themes/enterprise_gym_theme.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';

/// Resolve on each build. A gym's nested navigator may supply a more
/// specific theme than the root navigator used by account routes.
class AccountSummary {
  final EnterpriseGymTheme? tokens;
  const AccountSummary(this.tokens);
  factory AccountSummary.of(BuildContext context) => AccountSummary(
    Theme.of(context).extension<EnterpriseGymTheme>() ??
        TenantBrandService.to.activeBrand?.theme,
  );
  static const ink = Color(0xff141621);
  static const muted = Color(0xff454957);
  Color get brand => tokens?.primaryBrandColor ?? const Color(0xffff7800);
  Color get accent => tokens?.iconAccent ?? const Color(0xffb64900);
  Color get tint => Color.lerp(Colors.white, brand, .10)!;
  TextStyle style(double size, bool bold, [Color color = ink]) => TextStyle(
    inherit: false,
    fontFamily: 'P2PIntro',
    fontSize: size,
    fontWeight: bold ? FontWeight.w700 : FontWeight.w400,
    letterSpacing: -.25,
    height: 1.22,
    color: color,
  );
  Widget circle(IconData icon, String label, VoidCallback tap) => IconButton(
    tooltip: label,
    onPressed: tap,
    icon: Container(
      width: 34,
      height: 34,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(color: ink),
      ),
      child: Icon(icon, color: brand, size: 20),
    ),
  );
  Widget panel(List<Widget> items) => Container(
    margin: const EdgeInsets.only(bottom: 9),
    padding: const EdgeInsets.all(1),
    decoration: BoxDecoration(
      borderRadius: BorderRadius.circular(16),
      gradient: LinearGradient(colors: [ink, brand]),
      boxShadow: const [
        BoxShadow(
          color: Color(0x09000000),
          offset: Offset(0, 3),
          blurRadius: 9,
        ),
      ],
    ),
    child: Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(15),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          for (int i = 0; i < items.length; i++) ...[
            if (i > 0)
              Divider(
                height: 1,
                thickness: .6,
                indent: i == 1 ? 14 : 63,
                endIndent: 14,
                color: const Color(0xffdadbe0),
              ),
            items[i],
          ],
        ],
      ),
    ),
  );
  Widget line(
    String title,
    String detail,
    IconData icon,
    VoidCallback? tap, {
    bool heading = false,
    Widget? leading,
    Widget? trailing,
  }) => InkWell(
    onTap: tap,
    child: Container(
      constraints: const BoxConstraints(minHeight: 54),
      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 7),
      child: Row(
        children: [
          leading ??
              Container(
                width: 38,
                height: 32,
                decoration: BoxDecoration(
                  color: heading ? Colors.transparent : tint,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(icon, size: heading ? 27 : 23, color: brand),
              ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: style(
                    leading != null
                        ? 18
                        : heading
                        ? 16
                        : 14.5,
                    true,
                  ),
                ),
                if (detail.isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(detail, style: style(12.5, false, muted)),
                ],
              ],
            ),
          ),
          if (tap != null) ...[
            const SizedBox(width: 5),
            trailing ??
                Icon(
                  Icons.arrow_forward_ios_rounded,
                  size: 15,
                  color: leading == null ? brand : ink,
                ),
          ],
        ],
      ),
    ),
  );
}
