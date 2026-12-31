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
  static const _accent = Color(0xffe96912);
  static const _ink = Color(0xff242126);
  static const _muted = Color(0xff716b68);
  final _input = TextEditingController();
  final _scroll = ScrollController();
  final _focus = FocusNode();
  final _turns = <({String text, bool user})>[];
  bool _busy = false;
  String? _error, _lastQuestion, _pendingAction;

  @override
  void dispose() {
    _input.dispose();
    _scroll.dispose();
    _focus.dispose();
    super.dispose();
  }

  void _toLatest() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && _scroll.hasClients) {
        _scroll.animateTo(_scroll.position.maxScrollExtent,
          duration: const Duration(milliseconds: 220), curve: Curves.easeOut);
      }
    });
  }

  Future<void> _ask([String? preset, bool retry = false]) async {
    final message = (preset ?? _input.text).trim();
    if (_busy || message.isEmpty || message.length > 2000) return;
    _focus.unfocus();
    setState(() {
      _busy = true; _error = null; _pendingAction = null;
      _lastQuestion = message;
      if (!retry) _turns.add((text: message, user: true));
      _input.clear();
    });
    _toLatest();
    try {
      // Keep requests independent until server-side conversation ownership
      // is verified. Never submit or confirm a pending workout action here.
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
        setState(() {
          _turns.add((text: reply.trim(), user: false));
          final pending = data is Map ? data['pendingActionSummary'] : null;
          _pendingAction = pending is String && pending.trim().isNotEmpty ? pending.trim() : null;
        });
      } else {
        setState(() => _error = switch (res.statusCode) {
          401 => 'Your session expired. Sign in again to continue.',
          403 => 'Check your account or coach subscription.',
          409 => 'Your Hyperhuman coaching account needs setup.',
          429 => 'Kimba is busy. Try again shortly.',
          _ => 'Kimba could not respond. Please retry.',
        });
      }
    } catch (_) {
      if (mounted) setState(() => _error = 'Unable to connect. Check your connection and retry.');
    } finally {
      if (mounted) {
        setState(() => _busy = false);
        _toLatest();
      }
    }
  }

  void _newChat() {
    if (_busy) return;
    setState(() {
      _turns.clear(); _error = null; _pendingAction = null;
      _lastQuestion = null; _input.clear();
    });
  }

  Widget _suggestion(IconData icon, String title, String subtitle, VoidCallback action) =>
    Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Material(
        color: Colors.white.withOpacity(.92),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: Color(0xffeee7e0))),
        clipBehavior: Clip.antiAlias,
        child: InkWell(onTap: _busy ? null : action, child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
          child: Row(children: [
            Container(width: 38, height: 38,
              decoration: BoxDecoration(color: const Color(0xfffff1e5), borderRadius: BorderRadius.circular(12)),
              child: Icon(icon, color: _accent, size: 20)),
            const SizedBox(width: 10),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: _ink)),
              const SizedBox(height: 2),
              Text(subtitle, style: const TextStyle(fontSize: 11, color: _muted, height: 1.3)),
            ])),
            const Icon(Icons.arrow_outward_rounded, size: 17, color: _muted),
          ]),
        )),
      ),
    );

  Widget _welcome() => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
    const SizedBox(height: 18),
    const Center(child: _KimbaMark(size: 76)),
    const SizedBox(height: 16),
    Center(child: Text(widget.trainer ? 'How can I help, Coach?' : 'What are we working on today?',
      textAlign: TextAlign.center, style: const TextStyle(fontSize: 23, fontWeight: FontWeight.w600, color: _ink, letterSpacing: -.6))),
    const SizedBox(height: 6),
    Center(child: Text(widget.trainer ? 'Your assistant for programming and planning.' : 'Your AI companion for training and nutrition.',
      textAlign: TextAlign.center, style: const TextStyle(fontSize: 13, color: _muted))),
    const SizedBox(height: 26),
    const Text('GET STARTED', style: TextStyle(fontSize: 10, letterSpacing: 1.4, fontWeight: FontWeight.w600, color: _muted)),
    const SizedBox(height: 10),
    _suggestion(Icons.fitness_center_rounded, widget.trainer ? 'Draft a training program' : 'Build my next workout',
      'Exercises, sets and training goals', () => _ask('Help me draft a workout. Ask about goals and equipment first.')),
    _suggestion(Icons.restaurant_menu_rounded, 'Plan meals', 'Balanced meal and prep ideas',
      () => _ask('Help me draft balanced meal ideas. Ask about preferences and allergies.')),
    _suggestion(Icons.calendar_month_outlined, 'Organize my week', 'Create a practical training schedule',
      () => _ask('Help organize a realistic training schedule. Ask about availability.')),
    const SizedBox(height: 10),
    _tools(),
  ]);

  Widget _tools() => Wrap(spacing: 8, runSpacing: 4, children: [
    if (!widget.trainer) ...[
      ActionChip(avatar: const Icon(Icons.fitness_center, size: 15), label: const Text('Workout generator'),
        onPressed: _busy ? null : () => Navigator.of(context).push(MaterialPageRoute<void>(
          builder: (_) => WorkoutFinderFlow(trainerId: widget.coachId)))),
      ActionChip(avatar: const Icon(Icons.restaurant_menu, size: 15), label: const Text('Meal prep'),
        onPressed: _busy ? null : () => Navigator.of(context).push(MaterialPageRoute<void>(
          builder: (_) => const MealPlanScreen()))),
    ],
    if (widget.onSchedule != null) ActionChip(label: const Text('Open schedule'),
      onPressed: _busy ? null : () { Navigator.of(context).pop(); widget.onSchedule!(); }),
    if (widget.onTrainerPlans != null) ActionChip(label: const Text('Trainer plans'),
      onPressed: _busy ? null : () { Navigator.of(context).pop(); widget.onTrainerPlans!(); }),
  ]);

  Widget _bubble(({String text, bool user}) turn) => Padding(
    padding: const EdgeInsets.only(bottom: 14),
    child: Row(crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisAlignment: turn.user ? MainAxisAlignment.end : MainAxisAlignment.start,
      children: [
        if (!turn.user) ...[const _KimbaMark(size: 30), const SizedBox(width: 8)],
        Flexible(child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
          decoration: BoxDecoration(
            color: turn.user ? const Color(0xffffe9d6) : Colors.white,
            border: Border.all(color: turn.user ? const Color(0xffffd8b7) : const Color(0xffeee7e0)),
            borderRadius: BorderRadius.circular(17),
          ),
          child: SelectableText(turn.text, style: const TextStyle(fontSize: 14, color: _ink, height: 1.5)),
        )),
        if (turn.user) const SizedBox(width: 4),
      ]),
    ),
  );

  Widget _composer() => Container(
    decoration: const BoxDecoration(color: Color(0xfffdfaf7),
      border: Border(top: BorderSide(color: Color(0xffeee7e0)))),
    padding: const EdgeInsets.fromLTRB(14, 10, 14, 6),
    child: Column(mainAxisSize: MainAxisSize.min, children: [
      Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
        Expanded(child: TextField(
          controller: _input, focusNode: _focus, enabled: !_busy,
          maxLength: 2000, minLines: 1, maxLines: 4,
          textCapitalization: TextCapitalization.sentences,
          onChanged: (_) => setState(() {}),
          style: const TextStyle(fontSize: 14, color: _ink),
          decoration: InputDecoration(
            hintText: 'Ask Kimba anything…', counterText: '',
            hintStyle: const TextStyle(fontSize: 13, color: _muted),
            filled: true, fillColor: Colors.white,
            contentPadding: const EdgeInsets.symmetric(horizontal: 15, vertical: 14),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(24), borderSide: const BorderSide(color: Color(0xffe8dfd8))),
            enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(24), borderSide: const BorderSide(color: Color(0xffe8dfd8))),
          ),
        )),
        const SizedBox(width: 8),
        SizedBox.square(dimension: 48, child: IconButton.filled(
          tooltip: 'Send message',
          style: IconButton.styleFrom(backgroundColor: _accent, foregroundColor: Colors.white),
          onPressed: _busy || _input.text.trim().isEmpty ? null : () => _ask(),
          icon: _busy ? const SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
            : const Icon(Icons.arrow_upward_rounded, size: 23),
        )),
      ]),
      const SizedBox(height: 7),
      const Text('AI guidance · Review plans before saving. Keep private details out of chat.',
        textAlign: TextAlign.center, style: TextStyle(fontSize: 10, color: _muted, height: 1.3)),
    ]),
  );

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: const Color(0xfffcfaf8),
    appBar: AppBar(
      backgroundColor: const Color(0xfffcfaf8), surfaceTintColor: Colors.transparent,
      titleSpacing: 0,
      title: Row(children: [
        const _KimbaMark(size: 32),
        const SizedBox(width: 9),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(widget.coachId == null ? 'Ask Kimba' : 'Kimba + Your Coach',
            maxLines: 1, overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600, color: _ink)),
          const Text('AI fitness assistant', style: TextStyle(fontSize: 11, color: _muted)),
        ])),
      ]),
      actions: [IconButton(tooltip: 'New chat', onPressed: _busy ? null : _newChat,
        icon: const Icon(Icons.edit_square, size: 20))],
    ),
    body: SafeArea(top: false, child: Column(children: [
      Expanded(child: DecoratedBox(
        decoration: const BoxDecoration(gradient: LinearGradient(
          begin: Alignment.topRight, end: Alignment.bottomLeft,
          colors: [Color(0xffffefe2), Color(0xfffcfaf8), Color(0xfff6f4f5)],
          stops: [0, .42, 1])),
        child: ListView(controller: _scroll, keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          padding: const EdgeInsets.fromLTRB(18, 10, 18, 22), children: [
            if (_turns.isEmpty) _welcome()
            else ...[
              const Text('Each request is independent for now.', style: TextStyle(fontSize: 11, color: _muted)),
              const SizedBox(height: 12),
              for (final turn in _turns) _bubble(turn),
              if (_busy) const Row(children: [
                _KimbaMark(size: 30), SizedBox(width: 9),
                Text('Kimba is thinking…', style: TextStyle(fontSize: 12, color: _muted)),
              ]),
              if (_pendingAction != null) Container(
                margin: const EdgeInsets.only(top: 12),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(14)),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const Text('Suggested action · Not saved', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
                  const SizedBox(height: 5), Text(_pendingAction!, style: const TextStyle(fontSize: 13)),
                ]),
              ),
              if (_error != null) Padding(padding: const EdgeInsets.only(top: 10),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(_error!, style: const TextStyle(fontSize: 13, color: _ink)),
                  TextButton.icon(onPressed: _busy || _lastQuestion == null ? null : () => _ask(_lastQuestion, true),
                    icon: const Icon(Icons.refresh, size: 16), label: const Text('Retry')),
                ])),
              if (!_busy) _tools(),
            ],
          ]),
      )),
      _composer(),
    ])),
  );
}
