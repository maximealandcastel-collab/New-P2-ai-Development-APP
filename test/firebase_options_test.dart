import 'package:flutter_test/flutter_test.dart';
import 'package:pler_to_pler_app/firebase_options.dart';

void main() {
  test('native configuration remains available without build values', () {
    expect(
      firebaseOptions(apiKey: '', appId: '', sender: '', project: ''),
      isNull,
    );
  });

  test('partial build configuration fails without mixing projects', () {
    expect(
      () => firebaseOptions(
        apiKey: 'key',
        appId: 'app',
        sender: ' ',
        project: 'project',
      ),
      throwsStateError,
    );
  });

  test('complete build configuration maps all four fields', () {
    final options = firebaseOptions(
      apiKey: ' key ',
      appId: 'app',
      sender: '123',
      project: 'project',
    )!;
    expect(options.apiKey, 'key');
    expect(options.appId, 'app');
    expect(options.messagingSenderId, '123');
    expect(options.projectId, 'project');
  });
}
