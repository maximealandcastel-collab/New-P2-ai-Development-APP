import 'package:flutter/material.dart';

BoxDecoration postComposerSurface() => BoxDecoration(
  color: const Color(0xFFFCFAF9),
  border: Border.all(color: const Color(0xFFEDE7E4)),
  borderRadius: BorderRadius.circular(20),
  boxShadow: const [
    BoxShadow(color: Color(0x14B46E42), blurRadius: 18, offset: Offset(0, 6)),
  ],
);

class PostCategoryChoices extends StatelessWidget {
  const PostCategoryChoices({
    super.key,
    required this.labels,
    required this.icons,
    required this.selected,
    required this.onSelected,
  });

  final List<String> labels;
  final List<IconData> icons;
  final int selected;
  final ValueChanged<int>? onSelected;

  @override
  Widget build(BuildContext context) {
    final accent = Theme.of(context).colorScheme.primary;
    return LayoutBuilder(builder: (context, constraints) {
      const spacing = 6.0;
      final maxLabels = labels.length;
      final columns = MediaQuery.textScalerOf(context).scale(11) > 14
          ? 2
          : constraints.maxWidth < 315 ? 3 : maxLabels;
      final width = (constraints.maxWidth - (columns - 1) * spacing) / columns;
      return Wrap(
        spacing: spacing,
        runSpacing: spacing,
        children: [
          for (var i = 0; i < labels.length; i++)
            SizedBox(width: width, child: Semantics(
              selected: selected == i,
              button: true,
              child: Material(
                color: selected == i ? accent.withValues(alpha: .11) : const Color(0xFFFFFCFA),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                  side: BorderSide(color: selected == i
                      ? accent.withValues(alpha: .65) : const Color(0xFFF0E9E4)),
                ),
                clipBehavior: Clip.antiAlias,
                child: InkWell(
                  onTap: onSelected == null ? null : () => onSelected!(i),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 2, vertical: 10),
                    child: Column(mainAxisSize: MainAxisSize.min, children: [
                      Icon(icons[i], size: 20, color: selected == i ? accent : const Color(0xFF202127)),
                      const SizedBox(height: 5),
                      Text(labels[i], textAlign: TextAlign.center, style: const TextStyle(
                        fontSize: 11, height: 1.2, fontWeight: FontWeight.w500,
                        color: Color(0xFF202127))),
                    ]),
                  ),
                ),
              ),
            )),
        ],
      );
    });
  }
}
