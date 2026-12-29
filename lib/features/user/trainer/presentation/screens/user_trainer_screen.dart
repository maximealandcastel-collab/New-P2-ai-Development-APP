import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:pler_to_pler_app/features/contents/core/workout_tutorial.dart';
import 'package:pler_to_pler_app/features/user/workout/presentation/screens/workout_video_guide_screen.dart';
import 'package:pler_to_pler_app/widgets/coach_portrait.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:pler_to_pler_app/features/user/workout/data/models/workout_model.dart';
import 'package:pler_to_pler_app/features/user/workout_find/presentation/workout_find_screen.dart';
import 'package:pler_to_pler_app/services/api_urls.dart';
import 'package:pler_to_pler_app/services/network/api_client.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/trainer_library_screen.dart';
import 'package:pler_to_pler_app/features/home/widgets/ask_kimba_card.dart';
import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/features/anam/presentation/arguments/anam_call_args.dart';
import 'package:pler_to_pler_app/features/profile/presentation/controllers/profile_controller.dart';
import 'package:pler_to_pler_app/widgets/widgets.dart';

class UserTrainerScreen extends StatelessWidget {
  const UserTrainerScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Obx(() {
      final user = ProfileController.to.userData;
      final trainer = user?.subscribedTrainer;

      final id = trainer?.sId ?? '';
      final name = trainer?.name ?? 'Trainer';
      return PearlBody(
        arc: PearlArc.middleRight,
        secondaryArc: PearlArc.lowerLeft,
        child: CustomScrollView(
          slivers: [
            if (id.isEmpty)
              SliverFillRemaining(hasScrollBody: false,
                child: EmptyDataWidget(message: 'No subscribed trainer yet.'))
            else
              SliverToBoxAdapter(child: _Training(
                key: ValueKey('${user?.sId}/$id'),
                id: id,
                name: name,
                profileImage: trainer?.profileImage,
                expires: DateTime.tryParse(user?.subscriptionEndDate ?? ''),
                specialty: trainer?.specialty?.replaceAll('_', ' ') ?? '',
                onChat: () => Get.toNamed(AppRoute.chatScreen,
                  arguments: ChatScreenArgs(displayName: name, trainerId: id, isAnamEnabled: true)),
              )),
          ],
        ),
      );
    });
  }
}

class _Training extends StatefulWidget {
  const _Training({super.key, required this.id, required this.name,
    this.preview = false, this.profileImage, this.expires, required this.specialty, required this.onChat});
  final bool preview;
  final String id, name, specialty;
  final String? profileImage;
  final DateTime? expires;
  final VoidCallback onChat;

  @override
  State<_Training> createState() => _TrainingState();
}

class _TrainingState extends State<_Training> {
  late Future<List<String>> portraits = _photos();
  Future<List<String>> _photos() => widget.preview
      ? Future.value(coachPhotos(widget.profileImage, null))
      : loadCoachPhotos(widget.id);
  int variant = 0;

  Widget _portrait({bool banner = false}) => FutureBuilder<List<String>>(
    future: portraits,
    builder: (context, snapshot) {
      final urls = snapshot.data;
      return CoachPortrait(
        urls: urls != null && urls.isNotEmpty ? urls : coachPhotos(widget.profileImage, null),
        fallback: widget.preview && banner
            ? Image.asset('assets/images/workout_split_banner.png', fit: BoxFit.cover)
            : banner ? const SizedBox.expand() : const Icon(Icons.person_outline),
      );
    },
  );

  late Future<List<WorkoutModel>> plans = _fetch();

  BoxDecoration _card() => BoxDecoration(
    color: Colors.white,
    borderRadius: BorderRadius.circular(14),
    border: Border.all(color: const Color(0xffeeeeee)),
    boxShadow: const [BoxShadow(color: Color(0x0d000000), blurRadius: 8, offset: Offset(0, 3))],
  );

  void _showDetails(String title, List<Widget> children) {
    showModalBottomSheet<void>(
      context: context, showDragHandle: true, useSafeArea: true,
      isScrollControlled: true,
      builder: (sheet) => FractionallySizedBox(
        heightFactor: .7,
        child: ListView(padding: const EdgeInsets.all(20), children: [
          Text(title, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600)),
          const SizedBox(height: 8), ...children,
        ]),
      ),
    );
  }

  Widget _tile(IconData icon, String title, VoidCallback action, {bool active = false}) {
    final accent = TenantBrandService.to.primaryColor;
    return Expanded(child: Padding(
      padding: const EdgeInsets.symmetric(horizontal: 3),
      child: Material(
        color: active ? accent : Colors.white,
        elevation: 1, shadowColor: Colors.black12,
        borderRadius: BorderRadius.circular(12),
        child: InkWell(borderRadius: BorderRadius.circular(16), onTap: () { HapticFeedback.selectionClick(); action(); },
          child: Padding(padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 2),
            child: Column(children: [
              Icon(icon, color: active ? Colors.white : Colors.black87, size: 20),
              const SizedBox(height: 6),
              FittedBox(fit: BoxFit.scaleDown, child: Text(title, style: TextStyle(
                fontSize: 11, fontWeight: FontWeight.w500, color: active ? Colors.white : Colors.black87))),
            ]),
          ),
        ),
      ),
    ));
  }

  Widget _metric(IconData icon, String value, String label) => Expanded(
    child: Padding(padding: const EdgeInsets.symmetric(horizontal: 3, vertical: 8),
      child: Column(children: [
        Icon(icon, color: TenantBrandService.to.primaryColor, size: 18),
        const SizedBox(height: 5),
        Text(value, maxLines: 2, textAlign: TextAlign.center,
          style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600)),
        Text(label, textAlign: TextAlign.center, style: const TextStyle(fontSize: 10, color: Colors.black54)),
      ]),
    ),
  );

  Future<List<WorkoutModel>> _fetch() async {
    if (widget.preview) return previewWeek(DateTime.now(), variant);
    final response = await ApiClient.getData(ApiUrls.workoutList);
    if (response.statusCode != 200 || response.body is! Map || response.body['data'] is! List) {
      throw const FormatException('Workout list unavailable');
    }
    return coachWorkouts(WorkoutModel.listFromResponse(response.body), widget.id);
  }

  void _refresh() {
    if (mounted) setState(() {
      plans = _fetch();
      portraits = _photos();
    });
  }

  Future<void> _generate() async {
    if (widget.preview) {
      variant = (variant + 1) % 3;
      _refresh();
      return;
    }
    await Navigator.of(context).push(MaterialPageRoute<void>(
      builder: (_) => WorkoutFinderFlow(trainerId: widget.id)));
    _refresh();
  }

  @override
  Widget build(BuildContext context) {
    final accent = TenantBrandService.to.primaryColor;
    return Padding(
      padding: EdgeInsets.fromLTRB(14.w, 10, 14.w, MediaQuery.paddingOf(context).bottom + 24),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Row(children: [
          Icon(Icons.fitness_center, color: accent, size: 16),
          const SizedBox(width: 7),
          Text('MY TRAINING', style: TextStyle(color: accent, letterSpacing: 1.1,
              fontSize: 11, fontWeight: FontWeight.w600)),
        ]),
        const SizedBox(height: 8),
        Row(children: [
          Container(
            padding: const EdgeInsets.all(2),
            decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: accent, width: 2)),
            child: ClipOval(child: SizedBox.square(dimension: 44, child: _portrait())),
          ),
          const SizedBox(width: 10),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(widget.name, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
            if (widget.specialty.isNotEmpty)
              Text(widget.specialty, style: const TextStyle(fontSize: 12, color: Colors.black54, fontWeight: FontWeight.w400)),
            if (widget.expires != null)
              Text('Package ends ${MaterialLocalizations.of(context).formatMediumDate(widget.expires!.toLocal())}',
                style: const TextStyle(fontSize: 11, color: Colors.black54)),
          ])),
          Material(color: Colors.white, elevation: 0, borderRadius: BorderRadius.circular(10),
            child: IconButton(iconSize: 19, tooltip: 'Message coach', onPressed: widget.onChat, icon: const Icon(Icons.chat_bubble_outline))),
          const SizedBox(width: 6),
          Material(color: Colors.white, elevation: 2, borderRadius: BorderRadius.circular(13),
            child: IconButton(iconSize: 19, tooltip: 'Notifications', icon: const Icon(Icons.notifications_none),
              onPressed: () {
                if (widget.preview) {
                  _showDetails('Sample notifications', [const Text('This is a subscriber preview.')]);
                } else {
                  Get.toNamed(AppRoute.notificationsScreen);
                }
              })),
        ]),
        const SizedBox(height: 8),
        FutureBuilder<List<WorkoutModel>>(
          future: plans,
          builder: (context, snapshot) {
            if (widget.preview && snapshot.hasError) return const Text('Preview unavailable.');
            if (snapshot.hasError) {
              return Column(children: [
                TextButton(onPressed: _refresh, child: const Text('Retry workouts')),
                TrainerLibraryActions(trainerId: widget.id, trainerName: widget.name, onGenerate: _generate),
              ]);
            }
            if (!snapshot.hasData) return const LinearProgressIndicator();
            final now = DateTime.now();
            final start = DateTime(now.year, now.month, now.day - now.weekday + 1);
            final end = DateTime(start.year, start.month, start.day + 7);
            final week = snapshot.data!.where((w) {
              final day = DateTime.tryParse(w.completedAt ?? w.date ?? w.createdAt ?? '')?.toLocal();
              return day != null && !day.isBefore(start) && day.isBefore(end) && !w.isEmptyGenerationStub;
            }).toList();
            final done = week.where((w) => w.status == 'completed').length;
            final next = snapshot.data!.where((w) =>
                const ['pending','in_progress','started'].contains(w.status) &&
                w.aiPlan?.mainWork?.isNotEmpty == true).firstOrNull;
            final moves = next?.aiPlan?.mainWork ?? <WorkoutExerciseModel>[];
            final focus = next?.focusArea?.join(' & ').replaceAll('_', ' ') ?? '';
            final minutes = next?.aiPlan?.estimatedDurationMinutes ?? next?.duration;
            return TweenAnimationBuilder<double>(
              tween: Tween<double>(begin: 0, end: 1),
              duration: MediaQuery.disableAnimationsOf(context) ? Duration.zero : const Duration(milliseconds: 280),
              builder: (_, value, child) => Opacity(opacity: value, child: Transform.translate(offset: Offset(0, 5 * (1-value)), child: child)),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Container(
                decoration: _card(),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(14),
                  child: Stack(children: [
                    Positioned.fill(child: ColoredBox(color: const Color(0xfff5f5f5),
                      child: Align(alignment: Alignment.centerRight,
                        child: FractionallySizedBox(widthFactor: .55, heightFactor: 1, child: _portrait(banner: true))))),
                    const Positioned.fill(child: DecoratedBox(decoration: BoxDecoration(
                      gradient: LinearGradient(colors: [Colors.white, Color(0xfaffffff), Color(0x00ffffff)],
                        stops: [0, .49, .77])))),
                    Padding(padding: const EdgeInsets.all(11),
                      child: FractionallySizedBox(widthFactor: .62, alignment: Alignment.centerLeft,
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Container(padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                            decoration: BoxDecoration(border: Border.all(color: accent), borderRadius: BorderRadius.circular(20)),
                            child: Text('NEXT WORKOUT', style: TextStyle(color: accent, fontWeight: FontWeight.w600, fontSize: 10))),
                          const SizedBox(height: 8),
                          Text(next == null ? 'Build your next workout' : focus.isEmpty ? 'Your next workout' : '${focus[0].toUpperCase()}${focus.substring(1)}',
                            style: const TextStyle(color: Colors.black, fontSize: 20, height: 1.12, fontWeight: FontWeight.w600)),
                          const SizedBox(height: 8),
                          if (next != null) Text([
                            if (minutes != null) '$minutes min', '${moves.length} main exercises',
                          ].join(' · '), style: const TextStyle(fontSize: 11, color: Colors.black87, fontWeight: FontWeight.w500)),
                          const SizedBox(height: 8),
                          DecoratedBox(
                            decoration: BoxDecoration(borderRadius: BorderRadius.circular(24),
                              gradient: LinearGradient(colors: [accent, Color.alphaBlend(Colors.black.withOpacity(.16), accent)])),
                            child: TextButton.icon(
                              style: TextButton.styleFrom(foregroundColor: Colors.white, minimumSize: const Size(0, 40), padding: const EdgeInsets.symmetric(horizontal: 10), textStyle: const TextStyle(fontSize: 12)),
                              icon: Icon(next == null ? Icons.auto_awesome_outlined : Icons.play_arrow, size: 17),
                              label: Text(next == null ? 'Generate workout' : 'Start workout', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                              onPressed: next == null ? _generate : () async {
                                if (widget.preview) { await _guide(context, variant); return; }
                                await Get.toNamed(AppRoute.workoutPlanDetailsScreen, arguments: next.id);
                                _refresh();
                              },
                            ),
                          ),
                        ]),
                      ),
                    ),
                  ]),
                ),
              ),
              const SizedBox(height: 8),
              Row(children: [
                _tile(Icons.fitness_center, 'Workouts', () => _showDetails('Your workouts', [
                  if (snapshot.data!.isEmpty) const Text('No workouts yet.'),
                  for (final workout in snapshot.data!) ListTile(
                    title: Text(workout.focusArea?.join(' & ') ?? 'Workout'),
                    subtitle: Text(workout.status ?? ''),
                    onTap: () {
                      Navigator.of(context).pop();
                      if (widget.preview) { _guide(context, variant); }
                      else { Get.toNamed(AppRoute.workoutPlanDetailsScreen, arguments: workout.id); }
                    }),
                ]), active: true),
                _tile(Icons.restaurant_outlined, 'Nutrition', () => _showDetails('Nutrition', [
                  Text(next?.aiPlan?.nutritionTip ?? 'No coach nutrition guidance available for this workout yet.'),
                ])),
                _tile(Icons.trending_up, 'Progress', () => _showDetails('Weekly progress', [
                  Text('$done of ${week.length} workouts completed'),
                  const SizedBox(height: 8),
                  LinearProgressIndicator(value: week.isEmpty ? 0 : done / week.length, color: accent),
                ])),
                _tile(Icons.calendar_today_outlined, 'Plan', () => _showDetails('Your schedule', [
                  if (week.isEmpty) const Text('No sessions scheduled this week.'),
                  for (final workout in week) ListTile(
                    leading: Icon(workout.status == 'completed' ? Icons.check_circle_outline : Icons.calendar_today_outlined),
                    title: Text(workout.focusArea?.join(' & ') ?? 'Workout'),
                    subtitle: Text(workout.date ?? workout.status ?? ''),
                  ),
                ])),
              ]),
              if (!widget.preview) AskKimbaCard(coachId: widget.id),
              const SizedBox(height: 12),
              Row(children: [
                const Expanded(child: Text('Your Week', style: TextStyle(fontSize: 23, fontWeight: FontWeight.w800))),
                TextButton(onPressed: () => _showDetails('Your schedule', [
                  if (week.isEmpty) const Text('No sessions scheduled this week.'),
                  for (final workout in week) ListTile(title: Text(workout.focusArea?.join(' & ') ?? 'Workout'),
                    subtitle: Text(workout.date ?? workout.status ?? '')),
                ]), child: Text('View schedule →', style: TextStyle(color: accent, fontWeight: FontWeight.w500, fontSize: 12))),
              ]),
              Container(decoration: _card(), padding: const EdgeInsets.all(10), child: Row(children: [
                Icon(Icons.event_available, color: accent, size: 23),
                const SizedBox(width: 12),
                Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(week.isEmpty ? 'No sessions this week' : '$done of ${week.length} completed',
                    style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 12)),
                  const SizedBox(height: 8),
                  ClipRRect(borderRadius: BorderRadius.circular(8), child: TweenAnimationBuilder<double>(
                    tween: Tween<double>(begin: 0, end: week.isEmpty ? 0.0 : done / week.length),
                    duration: MediaQuery.disableAnimationsOf(context) ? Duration.zero : const Duration(milliseconds: 450),
                    builder: (_, value, __) => LinearProgressIndicator(minHeight: 5, value: value,
                      color: accent, backgroundColor: accent.withOpacity(.12)))),
                ])),
                const SizedBox(width: 10),
                Text('${week.isEmpty ? 0 : (done * 100 / week.length).round()}%', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
              ])),
              const SizedBox(height: 12),
              const Text('Your Program', style: TextStyle(fontSize: 23, fontWeight: FontWeight.w800)),
              const Text('Training built around your goals.', style: TextStyle(color: Colors.black54)),
              const SizedBox(height: 8),
              Builder(builder: (context) {
                final user = widget.preview ? null : ProfileController.to.userData;
                final days = widget.preview ? 3 : user?.trainingDaysPerWeek;
                final level = widget.preview ? 'Intermediate' : user?.fitnessLevel?.replaceAll('_', ' ');
                final goal = widget.preview ? 'Muscle gain' : user?.primaryGoal?.replaceAll('_', ' ');
                final tier = widget.preview ? 'Standard package' : user?.subscriptionTier;
                return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  Row(children: [
                    const Expanded(child: Text('Your Program', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600))),
                    if (tier != null && tier.isNotEmpty) Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(border: Border.all(color: accent.withOpacity(.5)), borderRadius: BorderRadius.circular(14), color: Colors.white),
                      child: Text(tier, style: TextStyle(fontSize: 10, color: accent, fontWeight: FontWeight.w500)),
                    ),
                  ]),
                  const SizedBox(height: 5),
                  Container(decoration: _card(), child: Row(children: [
                    _metric(Icons.fitness_center, days?.toString() ?? '—', 'Days/week'),
                    _metric(Icons.timer_outlined, minutes == null ? '—' : '$minutes min', 'Next session'),
                    _metric(Icons.bar_chart, level ?? '—', 'Level'),
                    _metric(Icons.flag_outlined, goal ?? '—', 'Goal'),
                  ])),
                ]);
              }),
              const SizedBox(height: 10),
              if (widget.preview)
                Material(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(18),
                  child: Column(children: [
                    ListTile(
                      leading: Icon(Icons.play_circle_outline, color: accent),
                      title: const Text('Video library'),
                      subtitle: const Text('3 sample demos'),
                      onTap: () => _guide(context, 0),
                    ),
                    ListTile(
                      leading: Icon(Icons.fitness_center, color: accent),
                      title: const Text('Generate workout'),
                      subtitle: const Text('Try another sample workout'),
                      onTap: _generate,
                    ),
                  ]),
                )
              else TrainerLibraryActions(trainerId: widget.id, trainerName: widget.name,
                showGenerate: true, onGenerate: _generate),
            ]));
          },
        ),
      ]),
    );
  }
}

List<WorkoutModel> coachWorkouts(List<WorkoutModel> records, String trainerId) =>
    WorkoutModel.dedupeById(records.where((w) => trainerId.isNotEmpty &&
        w.trainerId == trainerId && w.id?.isNotEmpty == true));


const _sessions = ['Lower body strength', 'Core & stability', 'Full body strength'];

List<WorkoutTutorial> _clips(int variant) => [
  for (var i = 0; i < 3; i++) WorkoutTutorial.values[(i + variant) % 3],
];

List<WorkoutModel> previewWeek(DateTime now, int variant) => [
  for (var day = 0; day < 3; day++)
    WorkoutModel(
      id: 'preview-$day',
      status: day == 0 ? 'completed' : 'pending',
      date: DateTime(now.year, now.month, now.day - now.weekday + 1 + day * 2).toIso8601String(),
      focusArea: [_sessions[(variant + day + 2) % 3]],
      duration: [30, 20, 35][(variant + day + 2) % 3],
      aiPlan: WorkoutAiPlanModel(mainWork: [
        for (final clip in _clips((variant + day + 2) % 3))
          WorkoutExerciseModel(exerciseName: clip.title, sets: 3, reps: '8'),
      ]),
    ),
];

Future<void> _guide(BuildContext context, int variant) =>
    WorkoutVideoGuideScreen.open(context, title: 'Sample · ${_sessions[variant]}', steps: [
      for (final clip in _clips(variant))
        WorkoutVideoStep(name: clip.title, sets: '3', reps: '8', rest: '60s', videoUrl: clip.url),
    ]);

typedef _PreviewCoach = ({String name, String specialty, String? image});

/// A public portrait and local-only example data. No membership or admin grants.
class SubscriberCoachPreview extends StatefulWidget {
  const SubscriberCoachPreview({super.key});

  @override
  State<SubscriberCoachPreview> createState() => _SubscriberCoachPreviewState();
}

class _SubscriberCoachPreviewState extends State<SubscriberCoachPreview> {
  static const _PreviewCoach sample = (name: 'Coach Marcus', specialty: 'Strength training', image: null);
  late final Future<List<_PreviewCoach>> coaches = _directory();
  int selected = 0;

  Future<List<_PreviewCoach>> _directory() async {
    try {
      final response = await http.get(Uri.parse('${ApiUrls.baseUrl}/trainer?page=1&limit=20'))
          .timeout(const Duration(seconds: 6));
      if (response.statusCode != 200) return [sample];
      final rows = jsonDecode(response.body)['data'];
      final options = <_PreviewCoach>[];
      for (final row in (rows as List).whereType<Map>()) {
        final name = row['name']?.toString().trim() ?? '';
        final account = row['userId'];
        final images = coachPhotos(row['profileImage'], account is Map ? account['profilePicture'] : null);
        if (name.isEmpty || images.isEmpty || row['isActive'] == false) continue;
        options.add((name: name, image: images.first,
          specialty: (row['specialty'] ?? 'Personal training').toString().replaceAll('_', ' ')));
      }
      if (options.isNotEmpty) return options;
    } catch (_) {
      // Allow offline previews without a login.
    }
    return [sample];
  }

  @override
  Widget build(BuildContext context) => FutureBuilder<List<_PreviewCoach>>(
    future: coaches,
    builder: (context, snapshot) {
      final options = snapshot.data ?? [sample];
      final coach = options[selected];
      return ListView(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(18, 10, 12, 0),
          child: Row(children: [
            const Expanded(child: Text('Subscriber preview · Sample data')),
            if (options.length > 1)
              TextButton(onPressed: () => setState(() => selected = (selected + 1) % options.length),
                child: const Text('Next coach')),
          ]),
        ),
        _Training(
          key: ValueKey((selected, coach.name, coach.image)),
          preview: true, id: 'preview', name: coach.name, profileImage: coach.image,
          specialty: '${coach.specialty} · Standard package',
          expires: DateTime.now().add(const Duration(days: 30)),
          onChat: () => showDialog<void>(context: context, builder: (context) => AlertDialog(
            title: Text(coach.name),
            content: const Text('Sample check-in\n\nHow did your last session feel? Let’s review your progress before the next workout.'),
            actions: [TextButton(onPressed: () => Navigator.pop(context), child: const Text('Close'))],
          )),
        ),
      ]);
    },
  );
}
