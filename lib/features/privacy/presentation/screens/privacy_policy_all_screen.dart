import 'package:pler_to_pler_app/features/settings/presentation/account_surface.dart';
import 'package:pler_to_pler_app/core/themes/brand_colors.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/enums/loading_state.dart';
import 'package:pler_to_pler_app/features/privacy/presentation/controllers/privacy_controller.dart';
import 'package:pler_to_pler_app/features/privacy/presentation/screens/legal_privacy_screen.dart';
import 'package:pler_to_pler_app/widgets/widgets.dart';

class PrivacyPolicyAllScreen extends StatefulWidget {
  const PrivacyPolicyAllScreen({super.key});

  @override
  State<PrivacyPolicyAllScreen> createState() => _PrivacyPolicyAllScreenState();
}

class _PrivacyPolicyAllScreenState extends State<PrivacyPolicyAllScreen> {
  late final String title;
  late final String key;
  late final bool _isConsentMode;
  final controller = PrivacyController.to;

  @override
  void initState() {
    super.initState();
    final args = Get.arguments as Map<String, dynamic>?;
    title = args?['title'] ?? 'Terms and Conditions';
    final lowerTitle = title.toLowerCase();
    final inferredKey = lowerTitle.contains('privacy')
        ? 'privacy'
        : lowerTitle.contains('about')
            ? 'about'
            : 'terms';
    key = args?['key'] ?? inferredKey;
    _isConsentMode = args?['consent'] == true;
    controller.setActiveKey(key);
  }

  @override
  Widget build(BuildContext context) {
    if (_isConsentMode) {
      return const LegalPrivacyScreen(consentMode: true);
    }

    return AccountInset(
      child: CustomScaffold(
        appBar: CustomAppBar(title: title),
        body: Obx(() {
          switch (controller.loadingState) {
            case LoadingState.initial:
            case LoadingState.loading:
              return const Center(child: CustomLoader());
            case LoadingState.offline:
            case LoadingState.error:
              return SingleChildScrollView(
                child: LedgerNotice(
                  icon: Icons.cloud_off_outlined,
                  message: 'Document unavailable',
                  onRefresh: () async => await controller.refresh(),
                ),
              );
            case LoadingState.loaded:
              return SingleChildScrollView(
                padding: EdgeInsets.fromLTRB(16.r, 8.r, 16.r, 40.r),
                child: _PrivacyContent(description: controller.description),
              );
          }
        }),
      ),
    );
  }
}

class _PrivacyContent extends StatelessWidget {
  const _PrivacyContent({required this.description});
  final String description;

  @override
  Widget build(BuildContext context) {
    if (description.isEmpty) {
      return Text(
        'No content available.',
        style: TextStyle(fontSize: 14.sp, color: Colors.grey.shade500),
      );
    }
    final b = BrandColors.of(context);
    final divider = RegExp(r'^[-─━_—=–\s]{3,}$');
    final lines = description
        .split('\n')
        .map((line) => line.trim())
        .where((line) => line.isNotEmpty && !divider.hasMatch(line))
        .toList();
    bool heading(String line) =>
        line.length < 110 &&
        (RegExp(r'^\d+[.)]\s+').hasMatch(line) ||
            (line.toUpperCase() == line && line.toLowerCase() != line));
    final sections = {
      for (var i = 1; i < lines.length; i++)
        if (heading(lines[i])) i: GlobalKey(),
    };
    return SelectionArea(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (sections.isNotEmpty)
            Align(
              alignment: Alignment.centerLeft,
              child: PopupMenuButton<int>(
                tooltip: 'Jump to section',
                itemBuilder: (_) => [
                  for (final i in sections.keys)
                    PopupMenuItem(value: i, child: Text(lines[i])),
                ],
                onSelected: (i) {
                  final target = sections[i]?.currentContext;
                  if (target != null)
                    Scrollable.ensureVisible(
                      target,
                      duration: const Duration(milliseconds: 250),
                    );
                },
                child: Chip(
                  backgroundColor: b.soft,
                  side: BorderSide.none,
                  avatar: Icon(
                    Icons.format_list_bulleted_rounded,
                    color: b.dark,
                    size: 19,
                  ),
                  label: const Text('Jump to section'),
                ),
              ),
            ),
          for (var i = 0; i < lines.length; i++)
            Builder(
              key: sections[i],
              builder: (context) {
                final line = lines[i];
                final date = line.toLowerCase().startsWith('last updated');
                final header = heading(line);
                return Semantics(
                  header: header,
                  child: Container(
                    padding: EdgeInsets.only(
                      top: header ? 20 : 6,
                      bottom: header ? 12 : 10,
                    ),
                    margin: EdgeInsets.only(top: header && i > 0 ? 14 : 0),
                    decoration: header && i > 0
                        ? const BoxDecoration(
                            border: Border(
                              top: BorderSide(color: Color(0xffe6e7ea)),
                            ),
                          )
                        : null,
                    child: Text(
                      line,
                      style: TextStyle(
                        color: date
                            ? b.dark
                            : header
                            ? const Color(0xff161923)
                            : const Color(0xff424755),
                        fontSize: date
                            ? 13
                            : header
                            ? (i == 0 ? 22 : 16)
                            : 16,
                        fontWeight: header ? FontWeight.w500 : FontWeight.w400,
                        height: header ? 1.25 : 1.55,
                      ),
                    ),
                  ),
                );
              },
            ),
        ],
      ),
    );
  }
}
