import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:pler_to_pler_app/features/contents/core/workout_tutorial.dart';
import 'package:pler_to_pler_app/features/user/workout/presentation/screens/workout_video_guide_screen.dart';
import 'package:pler_to_pler_app/widgets/coach_portrait.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:pler_to_pler_app/features/user/workout/data/models/workout_model.dart';
import 'package:pler_to_pler_app/features/user/workout_find/presentation/workout_find_screen.dart';
import 'package:pler_to_pler_app/features/contents/presentation/arguments/video_player_args.dart';
import 'package:pler_to_pler_app/services/api_urls.dart';
import 'package:pler_to_pler_app/services/network/api_client.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/trainer_library_screen.dart';
import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/features/anam/presentation/arguments/anam_call_args.dart';
import 'package:pler_to_pler_app/features/home/widgets/feed_app_bar.dart';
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
            FeedAppBarSliver(),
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
      padding: EdgeInsets.fromLTRB(18.w, 16, 18.w, 132),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text('MY TRAINING', style: TextStyle(color: accent, letterSpacing: 1.6,
            fontSize: 12, fontWeight: FontWeight.w600)),
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: CircleAvatar(backgroundColor: accent.withOpacity(.1),
              radius: 26, foregroundColor: accent,
              child: ClipOval(child: SizedBox.square(dimension: 52, child: _portrait()))),
          title: Text(widget.name, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w500)),
          subtitle: Text([
            if (widget.specialty.isNotEmpty) widget.specialty,
            if (widget.expires != null) 'Package ends ${MaterialLocalizations.of(context).formatMediumDate(widget.expires!.toLocal())}',
          ].join(' · ')),
          trailing: IconButton(tooltip: 'Message coach', onPressed: widget.onChat,
              icon: const Icon(Icons.chat_bubble_outline)),
        ),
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
            final demos = moves.where((m) => VideoPlayerArgs.httpsUrl(m.suggestedVideo) != null).take(2);
            return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(22),
                child: Stack(children: [
                  Positioned.fill(child: ColoredBox(
                    color: Color.alphaBlend(Colors.black.withOpacity(.72), accent),
                    child: Align(alignment: Alignment.centerRight,
                      child: FractionallySizedBox(widthFactor: .65, heightFactor: 1,
                        child: _portrait(banner: true))),
                  )),
                  const Positioned.fill(child: DecoratedBox(decoration: BoxDecoration(
                    gradient: LinearGradient(colors: [Color(0xff151416), Color(0xe6151416), Color(0x00151416)],
                      stops: [0, .38, 1]),
                  ))),
                  Container(
                    constraints: const BoxConstraints(minHeight: 166),
                    width: double.infinity,
                    alignment: Alignment.bottomLeft,
                    padding: const EdgeInsets.all(18),
                    child: FractionallySizedBox(widthFactor: .62, alignment: Alignment.centerLeft,
                child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(next == null ? 'Build your next workout' : focus.isEmpty ? 'Your next workout' : focus,
                      style: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.w500)),
                    if (next != null) Text([
                      if (minutes != null) '$minutes min', '${moves.length} main exercises',
                    ].join(' · '), style: const TextStyle(color: Colors.white)),
                  ]),
              ),
                  ),
                ]),
              ),
              const SizedBox(height: 12),
              DecoratedBox(
                decoration: BoxDecoration(borderRadius: BorderRadius.circular(30),
                  gradient: LinearGradient(colors: [Color.alphaBlend(Colors.black.withOpacity(.78), accent), accent])),
                child: TextButton.icon(
                  style: TextButton.styleFrom(foregroundColor: Colors.white, minimumSize: const Size(0, 50)),
                  icon: Icon(next == null ? Icons.auto_awesome_outlined : Icons.play_arrow),
                  label: Text(next == null ? 'Generate workout' : 'Start workout'),
                  onPressed: next == null ? _generate : () async {
                    if (widget.preview) {
                      await _guide(context, variant);
                      return;
                    }
                    await Get.toNamed(AppRoute.workoutPlanDetailsScreen, arguments: next.id);
                    _refresh();
                  },
                ),
              ),
              const SizedBox(height: 20),
              const Text('Your week', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w500)),
              Card(color: Colors.white, margin: const EdgeInsets.symmetric(vertical: 10), elevation: 0,
                child: ListTile(
                  leading: const Icon(Icons.calendar_today_outlined),
                  title: Text(week.isEmpty ? 'No sessions this week' : '$done of ${week.length} completed'),
                  subtitle: LinearProgressIndicator(value: week.isEmpty ? 0 : done / week.length, color: accent),
                  trailing: IconButton(icon: const Icon(Icons.refresh), tooltip: 'Refresh', onPressed: _refresh),
                )),
              if (demos.isNotEmpty)
                Wrap(spacing: 8, children: [
                  for (final m in demos)
                    ActionChip(avatar: const Icon(Icons.play_circle_outline),
                      label: Text(m.exerciseName ?? 'Exercise demo'),
                      onPressed: () => VideoPlayerArgs.open<void>(
                        videoUrl: m.suggestedVideo!, title: m.exerciseName)),
                ]),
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
                showGenerate: next != null, onGenerate: _generate),
            ]);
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
