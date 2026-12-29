import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/services/network/api_client.dart';
import 'package:pler_to_pler_app/features/user/workout_find/presentation/workout_find_screen.dart';
import 'package:pler_to_pler_app/features/user/meal_plan/presentation/meal_plan_screen.dart';

/// Native, role-aware entry point. AI suggestions are drafts, not saved actions.
class AskKimbaCard extends StatelessWidget {
  const AskKimbaCard({super.key, this.trainer = false, this.coachId, this.onSchedule, this.onTrainerPlans});
  final bool trainer;
  final String? coachId;
  final VoidCallback? onSchedule, onTrainerPlans;

  @override
  Widget build(BuildContext context) {
    const orange = Color(0xffff6800);
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      child: Material(
        color: const Color(0xfffff7ef),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: const BorderSide(color: Color(0xffffb77c))),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(
            builder: (_) => _KimbaPage(trainer: trainer, coachId: coachId, onSchedule: onSchedule, onTrainerPlans: onTrainerPlans))),
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(children: [
              const _KimbaMark(),
              const SizedBox(width: 12),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(coachId == null ? 'Ask Kimba' : 'Ask Kimba + Your Coach', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: orange)),
                const SizedBox(height: 3),
                Text(trainer ? 'Your assistant for client plans, meals and scheduling.' : 'Workouts, meal ideas and scheduling guidance.', style: const TextStyle(fontSize: 12, color: Color(0xff57463c))),
                const SizedBox(height: 8),
                Container(padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7), decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24)), child: const Row(children: [
                  Expanded(child: Text('Ask Kimba anything…', style: TextStyle(fontSize: 12))),
                  Icon(Icons.arrow_forward_rounded, color: orange, size: 19),
                ])),
              ])),
            ]),
          ),
        ),
      ),
    );
  }
}

/// Single small launcher, independent of dashboard layout.
class KimbaFloatingLauncher extends StatelessWidget {
  const KimbaFloatingLauncher({super.key, this.trainer = false, this.coachId, this.onSchedule, this.onTrainerPlans});
  final bool trainer;
  final String? coachId;
  final VoidCallback? onSchedule, onTrainerPlans;

  @override
  Widget build(BuildContext context) => Tooltip(
    message: coachId == null ? 'Ask Kimba' : 'Ask Kimba + Your Coach',
    child: Semantics(
      button: true,
      label: trainer ? 'Open Kimba trainer assistant' : 'Open Ask Kimba',
      child: SizedBox.square(dimension: 52, child: Material(
        color: Colors.transparent,
        shape: const CircleBorder(),
        child: InkWell(
          customBorder: const CircleBorder(),
          onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(
            builder: (_) => _KimbaPage(trainer: trainer, coachId: coachId,
              onSchedule: onSchedule, onTrainerPlans: onTrainerPlans))),
          child: Center(child: Stack(clipBehavior: Clip.none, children: [
            const _KimbaMark(size: 44),
            Positioned(top: 0, right: 0, child: Container(
              width: 9, height: 9,
              decoration: BoxDecoration(color: const Color(0xffff7500),
                shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 1.5)),
            )),
          ])),
        ),
      )),
    ),
  );
}

class _KimbaMark extends StatelessWidget {
  const _KimbaMark({this.size = 58});
  final double size;
  // Small embedded crop of the supplied Kimba artwork; no remote asset request.
  static final _art = base64Decode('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');

  @override
  Widget build(BuildContext context) => Container(
    width: size, height: size,
    decoration: BoxDecoration(shape: BoxShape.circle, color: Colors.white,
      border: Border.all(color: const Color(0xffff8a36), width: 1),
      boxShadow: const [BoxShadow(color: Color(0x30ff7500), blurRadius: 8, offset: Offset(0, 2))]),
    child: ClipOval(child: Image.memory(_art, fit: BoxFit.cover,
      excludeFromSemantics: true, errorBuilder: (_, __, ___) => const Icon(Icons.smart_toy_rounded, color: Color(0xffef6500)))),
  );
}

class _KimbaPage extends StatefulWidget {
  const _KimbaPage({required this.trainer, this.coachId, this.onSchedule, this.onTrainerPlans});
  final bool trainer;
  final String? coachId;
  final VoidCallback? onSchedule, onTrainerPlans;
  @override
  State<_KimbaPage> createState() => _KimbaPageState();
}

class _KimbaPageState extends State<_KimbaPage> {
  final _input = TextEditingController();
  bool _busy = false;
  String? _question, _reply, _error;

  @override
  void dispose() { _input.dispose(); super.dispose(); }

  Future<void> _ask([String? preset]) async {
    final message = (preset ?? _input.text).trim();
    if (_busy || message.isEmpty || message.length > 2000) return;
    setState(() { _busy = true; _question = message; _reply = null; _error = null; });
    try {
      final res = await ApiClient.postData('/hyperhuman/kimba/ask', {
        'message': message,
        'assistantMode': widget.trainer ? 'trainer' : 'user',
        if (widget.coachId != null) 'trainerId': widget.coachId,
      });
      if (!mounted) return;
      final body = res.body;
      final data = body is Map ? body['data'] : null;
      final reply = data is Map ? data['reply'] : null;
      if (res.statusCode == 200 && reply is String && reply.trim().isNotEmpty) {
        setState(() { _reply = reply; _input.clear(); });
      } else {
        setState(() => _error = res.statusCode == 403 ? 'Check your account or coach subscription.' : res.statusCode == 429 ? 'Too many requests. Try again shortly.' : 'Kimba is unavailable. Please retry.');
      }
    } catch (_) {
      if (mounted) setState(() => _error = 'Unable to connect to Kimba.');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(widget.coachId == null ? 'Ask Kimba' : 'Kimba + Your Coach')),
    body: SafeArea(child: ListView(padding: const EdgeInsets.all(16), children: [
      const Center(child: _KimbaMark()),
      const SizedBox(height: 8),
      Text(widget.trainer ? 'Your AI trainer assistant' : 'Your AI fitness coach', style: Theme.of(context).textTheme.titleLarge),
      const Text('AI suggestions need review. Do not share private client or medical information. Plans are not saved automatically.'),
      const SizedBox(height: 12),
      Wrap(spacing: 8, runSpacing: 4, children: [
        ActionChip(label: const Text('Workout ideas'), onPressed: _busy ? null : () => _ask('Help me draft a workout. Ask about goals and equipment first.')),
        ActionChip(label: const Text('Meal ideas'), onPressed: _busy ? null : () => _ask('Help me draft balanced meal ideas. Ask about preferences and allergies.')),
        ActionChip(label: const Text('Schedule ideas'), onPressed: _busy ? null : () => _ask('Help organize a realistic training schedule. Ask about availability.')),
      ]),
      const SizedBox(height: 12),
      if (!widget.trainer) ...[
        OutlinedButton.icon(icon: const Icon(Icons.fitness_center), label: const Text('Generate workout in app'), onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => WorkoutFinderFlow(trainerId: widget.coachId)))),
        OutlinedButton.icon(icon: const Icon(Icons.restaurant_menu), label: const Text('Open meal plans'), onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const MealPlanScreen()))),
      ],
      if (widget.onSchedule != null) OutlinedButton(onPressed: () { Navigator.of(context).pop(); widget.onSchedule!(); }, child: const Text('Open schedule')),
      if (widget.onTrainerPlans != null) OutlinedButton(onPressed: () { Navigator.of(context).pop(); widget.onTrainerPlans!(); }, child: const Text('Open trainer plans')),
      const SizedBox(height: 12),
      TextField(controller: _input, maxLength: 2000, minLines: 1, maxLines: 4, decoration: const InputDecoration(border: OutlineInputBorder(), hintText: 'Ask Kimba anything…')),
      FilledButton(onPressed: _busy ? null : () => _ask(), child: const Text('Ask Kimba')),
      if (_busy) const LinearProgressIndicator(),
      if (_question != null) Padding(padding: const EdgeInsets.only(top: 16), child: Text(_question!, style: const TextStyle(fontWeight: FontWeight.w600))),
      if (_reply != null) Padding(padding: const EdgeInsets.only(top: 12), child: SelectableText(_reply!)),
      if (_error != null) ...[Text(_error!), TextButton(onPressed: _busy ? null : () => _ask(_question), child: const Text('Retry'))],
    ])),
  );
}
