import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/widgets/custom_network_image.dart';

class ProfileCreatedScreen extends StatelessWidget {
  const ProfileCreatedScreen({
    super.key,
    required this.trainer,
    required this.firstName,
    required this.onContinue,
    this.photoUrl,
    this.preview = false,
  });

  final bool trainer, preview;
  final String firstName;
  final String? photoUrl;
  final VoidCallback onContinue;
  static const _orange = Color(0xffff7900);
  static const _ink = Color(0xff101320);

  Widget _portrait(double size) {
    final name = firstName.trim();
    return Center(
      child: SizedBox.square(
        dimension: size,
        child: Stack(
          children: [
            Positioned.fill(
              child: Container(
                padding: const EdgeInsets.all(5),
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: Colors.white,
                  border: Border.all(color: _orange, width: 2),
                  boxShadow: const [
                    BoxShadow(
                      color: Color(0x32ff8b22),
                      blurRadius: 26,
                      offset: Offset(0, 10),
                    ),
                  ],
                ),
                child: ClipOval(
                  child: CustomNetworkImage(
                    height: size,
                    width: size,
                    imageUrl: photoUrl,
                    boxShape: BoxShape.circle,
                    fallbackAsset: ColoredBox(
                      color: const Color(0xffffead7),
                      child: Center(
                        child: name.isEmpty
                            ? Icon(
                                Icons.person_outline_rounded,
                                size: size * .5,
                                color: _orange,
                              )
                            : Text(
                                name.characters.first.toUpperCase(),
                                textScaler: TextScaler.noScaling,
                                style: TextStyle(
                                  color: const Color(0xffbd4700),
                                  fontSize: size * .39,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
            Positioned(
              right: size * .065,
              bottom: size * .07,
              child: Container(
                width: size * .27,
                height: size * .27,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: _orange,
                  border: Border.all(color: Colors.white, width: 3),
                ),
                child: Icon(
                  Icons.check_rounded,
                  color: Colors.white,
                  size: size * .17,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _milestones(BuildContext context) {
    final entries = [
      (Icons.person_outline_rounded, 'Profile created'),
      (
        Icons.calendar_today_outlined,
        trainer ? 'Set availability' : 'Plan workouts',
      ),
      (Icons.bolt_outlined, trainer ? 'Coach clients' : 'Start training'),
    ];
    final vertical = MediaQuery.textScalerOf(context).scale(13) > 17;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: const Color(0xfffff6ee),
        borderRadius: BorderRadius.circular(24),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 20),
        child: Flex(
          direction: vertical ? Axis.vertical : Axis.horizontal,
          children: [
            for (final (i, entry) in entries.indexed) ...[
              if (i > 0)
                SizedBox(
                  height: vertical ? 12 : 50,
                  width: 1,
                  child: vertical
                      ? null
                      : const ColoredBox(color: Color(0xffffd5b5)),
                ),
              Flexible(
                flex: vertical ? 0 : 1,
                fit: vertical ? FlexFit.loose : FlexFit.tight,
                child: Flex(
                  direction: vertical ? Axis.horizontal : Axis.vertical,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    CircleAvatar(
                      backgroundColor: const Color(0xffffe8d4),
                      radius: 21,
                      child: Icon(
                        entry.$1,
                        color: const Color(0xffea7100),
                        size: 24,
                      ),
                    ),
                    const SizedBox(height: 7, width: 12),
                    Flexible(
                      flex: vertical ? 1 : 0,
                      child: Text(
                        entry.$2,
                        textAlign: vertical
                            ? TextAlign.start
                            : TextAlign.center,
                        style: const TextStyle(
                          fontSize: 13,
                          height: 1.2,
                          color: _ink,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final name = firstName.trim();
    return PopScope(
      canPop: preview,
      child: Scaffold(
        backgroundColor: Colors.white,
        body: SafeArea(
          child: LayoutBuilder(
            builder: (context, box) {
              final compact = box.maxHeight < 740;
              return SingleChildScrollView(
                child: ConstrainedBox(
                  constraints: BoxConstraints(minHeight: box.maxHeight),
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 500),
                      child: Padding(
                        padding: EdgeInsets.symmetric(
                          horizontal: box.maxWidth < 360 ? 14 : 20,
                          vertical: 24,
                        ),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Image.asset(
                              'assets/images/logo.png',
                              height: compact ? 48 : 64,
                              excludeFromSemantics: true,
                            ),
                            const Text.rich(
                              TextSpan(
                                text: 'P2P ',
                                children: [
                                  TextSpan(
                                    text: 'FitTech AI',
                                    style: TextStyle(color: _orange),
                                  ),
                                ],
                              ),
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                fontSize: 19,
                                fontWeight: FontWeight.w800,
                                color: _ink,
                              ),
                            ),
                            SizedBox(height: compact ? 22 : 34),
                            _portrait(compact ? 128 : 166),
                            const SizedBox(height: 24),
                            const Text.rich(
                              TextSpan(
                                text: 'Your Profile is ',
                                children: [
                                  TextSpan(
                                    text: 'Created!',
                                    style: TextStyle(color: _orange),
                                  ),
                                ],
                              ),
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                fontSize: 30,
                                letterSpacing: -.8,
                                height: 1.15,
                                color: _ink,
                                fontWeight: FontWeight.w900,
                              ),
                            ),
                            const SizedBox(height: 15),
                            Text.rich(
                              TextSpan(
                                text: name.isEmpty
                                    ? "Welcome! "
                                    : "Welcome, $name! ",
                                children: const [
                                  WidgetSpan(
                                    alignment: PlaceholderAlignment.middle,
                                    child: Icon(
                                      Icons.waving_hand,
                                      color: Color(0xffffad25),
                                      size: 22,
                                    ),
                                  ),
                                ],
                              ),
                              textAlign: TextAlign.center,
                              style: const TextStyle(
                                fontSize: 21,
                                fontWeight: FontWeight.w800,
                                color: _ink,
                              ),
                            ),
                            const SizedBox(height: 9),
                            Text(
                              trainer
                                  ? 'Your trainer profile is ready on P2P FitTech AI.'
                                  : 'Your member profile is ready on P2P FitTech AI.',
                              textAlign: TextAlign.center,
                              style: const TextStyle(
                                color: Color(0xff646879),
                                fontSize: 14,
                                height: 1.4,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                            SizedBox(height: compact ? 20 : 30),
                            _milestones(context),
                            SizedBox(height: compact ? 24 : 34),
                            DecoratedBox(
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(19),
                                gradient: const LinearGradient(
                                  colors: [
                                    Color(0xffff792f),
                                    Color(0xfff65300),
                                  ],
                                ),
                              ),
                              child: TextButton(
                                style: TextButton.styleFrom(
                                  foregroundColor: Colors.white,
                                  minimumSize: const Size.fromHeight(56),
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(19),
                                  ),
                                ),
                                onPressed: onContinue,
                                child: Text(
                                  preview
                                      ? (trainer
                                            ? 'Preview member signup →'
                                            : 'Preview trainer signup →')
                                      : 'Go to My Dashboard →',
                                  textAlign: TextAlign.center,
                                  style: const TextStyle(
                                    fontSize: 17,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              );
            },
          ),
        ),
      ),
    );
  }
}
