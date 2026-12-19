import 'package:get/get.dart';
import 'package:pler_to_pler_app/features/bottom_nav_bar/presentation/controller/bottom_nav_bar_controller.dart';
import 'package:pler_to_pler_app/features/bottom_nav_bar/data/models/nav_item_model.dart';
import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:pler_to_pler_app/core/utils/constants/image_path.dart';
import 'package:pler_to_pler_app/features/gyms/presentation/widgets/tenant_image.dart';
import 'package:pler_to_pler_app/features/gyms/data/services/enterprise_service.dart';

class PlatformBrandHeader extends StatelessWidget {
  const PlatformBrandHeader({super.key, this.compact = false});
  final bool compact;
  @override
  Widget build(BuildContext context) => ValueListenableBuilder(
    valueListenable: EnterpriseService.instance.active,
    builder: (context, _, __) {
      final tenant = TenantBrandService.to;
      final logo = tenant.logoAssetPath ?? '';
      final header = Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 5),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              tenant.isWhiteLabeled
                  ? 'POWERED BY P2P FITTECH AI'
                  : 'POWERED BY',
              style: TextStyle(
                decoration: TextDecoration.none,
                fontSize: compact ? 9 : 10,
                fontWeight: FontWeight.w600,
                letterSpacing: 1.05,
                height: 1.15,
                color: const Color(0xff60636a),
              ),
            ),
            const SizedBox(height: 3),
            Row(
              children: [
                SizedBox.square(
                  dimension: compact ? 24 : 34,
                  child: TenantImage(
                    logo.isEmpty ? ImagePath.adminLogo : logo,
                    fit: BoxFit.contain,
                  ),
                ),
                Container(
                  margin: EdgeInsets.symmetric(horizontal: compact ? 7 : 9),
                  width: 1.5,
                  height: compact ? 14 : 20,
                  color: tenant.primaryColor,
                ),
                Flexible(
                  child: Text(
                    tenant.displayName,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      decoration: TextDecoration.none,
                      fontSize: compact ? 13 : 16,
                      letterSpacing: -.3,
                      height: 1.15,
                      fontWeight: FontWeight.w600,
                      color: const Color(0xff161619),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      );
      // The member home already shows the complete gym identity below the greeting.
      if (compact ||
          !tenant.isWhiteLabeled ||
          !Get.isRegistered<BottomNavBarController>())
        return header;
      final tabs = BottomNavBarController.to;
      return Obx(() {
        final selected = tabs.selectedIndex;
        final items = tabs.navItems;
        final memberHome =
            items.any((item) => item.id == NavItemId.history) &&
            selected >= 0 &&
            selected < items.length &&
            items[selected].id == NavItemId.home;
        return memberHome ? const SizedBox.shrink() : header;
      });
    },
  );
}
