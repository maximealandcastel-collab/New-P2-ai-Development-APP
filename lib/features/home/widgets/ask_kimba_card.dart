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

class _KimbaMark extends StatelessWidget {
  const _KimbaMark();
  @override
  Widget build(BuildContext context) => Container(
    width: 58, height: 58,
    decoration: BoxDecoration(borderRadius: BorderRadius.circular(20), gradient: const LinearGradient(colors: [Color(0xffffa344), Color(0xfff25c00)])),
    child: const Center(child: Icon(Icons.smart_toy_rounded, size: 36, color: Colors.white)),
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
