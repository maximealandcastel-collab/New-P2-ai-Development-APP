import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/services/admin_mode_service.dart';
import 'package:pler_to_pler_app/core/themes/brand_colors.dart';

// The mode selector lives in the root overlay, above pushed routes.
class AccountInset extends StatelessWidget {
  const AccountInset({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) {
    if (!Get.isRegistered<AdminModeService>() || !AdminModeService.to.isAdmin)
      return child;
    final media = MediaQuery.of(context);
    final top = media.viewPadding.top + 42 + media.textScaler.scale(36);
    return ColoredBox(
      color: Theme.of(context).scaffoldBackgroundColor,
      child: Padding(
        padding: EdgeInsets.only(top: top),
        child: MediaQuery.removePadding(
          context: context,
          removeTop: true,
          child: child,
        ),
      ),
    );
  }
}

class AccountPanel extends StatelessWidget {
  const AccountPanel({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(20),
      border: Border.all(color: const Color(0xffebe9e7)),
      boxShadow: const [
        BoxShadow(
          color: Color(0x070f172a),
          blurRadius: 18,
          offset: Offset(0, 6),
        ),
      ],
    ),
    child: child,
  );
}

class LedgerNotice extends StatelessWidget {
  const LedgerNotice({
    super.key,
    required this.message,
    required this.onRefresh,
    required this.icon,
    this.hint,
  });
  final String message;
  final String? hint;
  final VoidCallback onRefresh;
  final IconData icon;
  @override
  Widget build(BuildContext context) {
    final brand = BrandColors.of(context);
    return AccountPanel(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            CircleAvatar(
              radius: 18,
              backgroundColor: brand.soft,
              child: Icon(icon, size: 18, color: brand.dark),
            ),
            const SizedBox(height: 9),
            Text(
              message,
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 15,
                fontWeight: FontWeight.w500,
                letterSpacing: -.2,
              ),
            ),
            if (hint != null)
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Text(
                  hint!,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 13,
                    height: 1.45,
                    color: Color(0xff606571),
                    fontWeight: FontWeight.w400,
                  ),
                ),
              ),
            const SizedBox(height: 5),
            TextButton.icon(
              onPressed: onRefresh,
              style: TextButton.styleFrom(
                foregroundColor: brand.dark,
                backgroundColor: brand.soft,
                padding: const EdgeInsets.symmetric(horizontal: 14),
              ),
              icon: const Icon(Icons.refresh_rounded, size: 18),
              label: const Text('Refresh', style: TextStyle(fontSize: 13)),
            ),
          ],
        ),
      ),
    );
  }
}
