import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/widgets/account_summary.dart';
import '../screens/enterprise_module_screen.dart';

/// Navigation and module availability remain owned by the calling screen.
class GymOptions extends StatelessWidget {
  const GymOptions({
    super.key,
    required this.menu,
    required this.modules,
    required this.admin,
    required this.onOpen,
  });
  final AccountSummary menu;
  final List<EnterpriseModule> modules;
  final bool admin;
  final ValueChanged<EnterpriseModule> onOpen;
  static const details = {
    'signups': (Icons.person_add_alt_1_outlined, 'Review join requests'),
    'members': (Icons.groups_outlined, 'Member directory'),
    'plans': (Icons.card_membership_outlined, 'Membership options and pricing'),
    'subscriptions': (Icons.receipt_long_outlined, 'Membership status'),
    'trainers': (Icons.fitness_center_outlined, 'Coaching team'),
    'facility': (Icons.business_outlined, 'Gym details'),
    'locations': (Icons.place_outlined, 'Gym locations'),
    'classes': (Icons.calendar_today_outlined, 'Class schedule'),
    'content': (Icons.video_library_outlined, 'Gym library'),
    'activity': (Icons.history_outlined, 'Recent gym activity'),
    'analytics': (Icons.analytics_outlined, 'Gym performance'),
  };
  @override
  Widget build(BuildContext context) => menu.panel([
    menu.line(
      admin ? 'Management' : 'My gym',
      admin ? 'Members, facilities and programs' : 'Services and membership',
      Icons.dashboard_outlined,
      null,
      heading: true,
    ),
    for (final module in modules)
      KeyedSubtree(
        key: ValueKey('gym-option-${module.resource}'),
        child: menu.line(
          module.title,
          details[module.resource]?.$2 ?? '',
          details[module.resource]?.$1 ?? Icons.apps_outlined,
          () => onOpen(module),
        ),
      ),
  ]);
}
