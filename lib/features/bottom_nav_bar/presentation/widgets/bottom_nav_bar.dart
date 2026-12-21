import 'package:pler_to_pler_app/core/themes/p2p_design_tokens.dart';
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:pler_to_pler_app/features/bottom_nav_bar/data/models/nav_item_model.dart';
import 'package:pler_to_pler_app/features/bottom_nav_bar/presentation/controller/bottom_nav_bar_controller.dart';
import 'package:pler_to_pler_app/features/bottom_nav_bar/presentation/widgets/nav_fab_widget.dart';
import 'package:pler_to_pler_app/features/bottom_nav_bar/presentation/widgets/nav_item_widget.dart';

/// BottomNavBar
///
/// Uses BackdropFilter (frosted glass) instead of liquid_glass_renderer.
/// liquid_glass_renderer's LiquidGlass layer consumed all pointer events,
/// making every tab tap a no-op. BackdropFilter is transparent to touches.
class BottomNavBar extends StatelessWidget {
  final List<NavItemModel> navItems;

  const BottomNavBar({super.key, required this.navItems});

  /// How many tabs sit to the left of the centre FAB. Splitting the row in
  /// half keeps the FAB centred whether the role has 5 tabs or 6.
  int _fabPosition(int itemCount) => itemCount ~/ 2;

  Widget _buildNavTapTarget(
    BottomNavBarController controller,
    int index,
    NavItemModel navItem,
  ) {
    final isSelected = controller.selectedIndex == index;
    return Expanded(
      child: Semantics(
        button: true,
        selected: isSelected,
        label: navItem.label,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: () {
            if (!isSelected) {
              HapticFeedback.selectionClick();
              controller.onChange(index);
            }
          },
          child: SizedBox(
            height: 46.h,
            child: BottomNavItem(index: index, navItem: navItem),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final controller = BottomNavBarController.to;

    return Padding(
      padding: EdgeInsets.fromLTRB(
        14.w,
        0,
        14.w,
        MediaQuery.of(context).padding.bottom + 6.h,
      ),
      child: Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(28.r),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF141826).withValues(alpha: 0.08),
              blurRadius: 22,
              offset: const Offset(0, 8),
            ),
          ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(28.r),
          child: BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
            child: Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    Colors.white.withValues(alpha: 0.82),
                    const Color(0xFFECEEF4).withValues(alpha: 0.74),
                  ],
                ),
                borderRadius: BorderRadius.circular(28.r),
                border: Border.all(
                  color: Colors.white.withValues(alpha: 0.94),
                  width: 1.2,
                ),
              ),
              padding: EdgeInsets.symmetric(horizontal: 6.w, vertical: 4.h),
              // Built from navItems.length rather than fixed indices. The old
              // version hardcoded 0-4, which left the 6th tab with no tap target
              // at all — that is trainers' Messages tab and affiliates' Earnings
              // tab, both mounted in the stack but unreachable.
              child: Row(
                children: [
                  Expanded(
                    child: Row(
                      children: [
                        for (int i = 0;
                            i < _fabPosition(navItems.length);
                            i++)
                          _buildNavTapTarget(controller, i, navItems[i]),
                      ],
                    ),
                  ),
                  // Equal-width left and right groups keep this geometrically
                  // centered for both five-tab and six-tab role sets.
                  SizedBox(
                    width: 52.w,
                    height: 46.h,
                    child: Semantics(
                      button: true,
                      label: 'Create',
                      child: GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: () =>
                            NavFabWidget.show(context, controller.fabItems),
                        child: Center(
                          child: Container(
                            height: 42.h,
                            width: 42.w,
                            decoration: P2PAccentPill.decoration(
                              radius: 21.r, circular: true,
                            ),
                            child: Icon(Icons.add,
                              color: Colors.white, size: 26.sp),
                          ),
                        ),
                      ),
                    ),
                  ),
                  Expanded(
                    child: Row(
                      children: [
                        for (int i = _fabPosition(navItems.length);
                            i < navItems.length;
                            i++)
                          _buildNavTapTarget(controller, i, navItems[i]),
                      ],
                    ),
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
