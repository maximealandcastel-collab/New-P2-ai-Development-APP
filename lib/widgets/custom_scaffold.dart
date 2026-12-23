import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:pler_to_pler_app/widgets/keyboard_dismiss_on_tap.dart';
class CustomScaffold extends StatelessWidget {
  const CustomScaffold(
      {super.key,
      this.appBar,
      this.usePearlBackground = true,
      this.secondaryArc,
      this.body,
      this.floatingActionButton,
      this.bottomNavigationBar,
      this.paddingSide, this.resizeToAvoidBottomInset, this.endDrawer});

  final bool usePearlBackground;
  final PearlArc? secondaryArc;
  final PreferredSizeWidget? appBar;
  final Widget? body;
  final Widget? floatingActionButton;
  final Widget? bottomNavigationBar;
  final Widget? endDrawer;
  final double? paddingSide;
  final bool? resizeToAvoidBottomInset;

  @override
  Widget build(BuildContext context) {
    final content = KeyboardDismissOnTap(
      child: SafeArea(
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: paddingSide ?? 20.w),
          child: body,
        ),
      ),
    );
    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      appBar: appBar,
      body: usePearlBackground ? PearlBody(secondaryArc: secondaryArc, child: content) : content,
      floatingActionButton: floatingActionButton,
      endDrawer: endDrawer,
      bottomNavigationBar: bottomNavigationBar,
        resizeToAvoidBottomInset: resizeToAvoidBottomInset
    );
  }
}
