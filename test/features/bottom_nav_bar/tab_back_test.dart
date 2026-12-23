import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pler_to_pler_app/features/bottom_nav_bar/data/models/nav_item_model.dart';
import 'package:pler_to_pler_app/features/bottom_nav_bar/presentation/controller/bottom_nav_bar_controller.dart';

class _Tabs extends BottomNavBarController {
  @override
  List<NavItemModel> get navItems => [
    for (final id in [NavItemId.home, NavItemId.history, NavItemId.gyms])
      NavItemModel(id: id, icon: '', label: id.name, screen: const SizedBox()),
  ];
}

void main() {
  test('Back retraces tabs and ignores repeat taps', () {
    final tabs = _Tabs();
    tabs.onChange(1);
    tabs.onChange(2);
    tabs.onChange(2);
    tabs.backOneTab();
    expect(tabs.selectedIndex, 1);
    tabs.backOneTab();
    expect(tabs.selectedIndex, 0);
  });

  test('Home and session reset clear previous tabs', () {
    final tabs = _Tabs();
    for (final reset in [() => tabs.onChange(0), tabs.resetIndex]) {
      tabs.onChange(1);
      tabs.onChange(2);
      reset();
      tabs.onChange(2);
      tabs.backOneTab();
      expect(tabs.selectedIndex, 0);
    }
  });
}
