import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:pler_to_pler_app/features/subscribe/domain/restore_guard.dart';

void main() {
  late RestoreGuard guard;
  late Completer<void> store;
  late int calls;
  late String state;
  setUp(() {
    guard = RestoreGuard();
    store = Completer<void>();
    calls = 0;
    state = 'waiting';
  });

  Future<void> restore() => guard.run(
    restore: () {
      calls++;
      return store.future;
    },
    onEmpty: () => state = 'idle',
    onFailure: () => state = 'failed',
  );

  test('duplicate restore taps issue only one request', () async {
    final first = restore();
    await restore();
    expect(calls, 1);
    store.complete();
    await first;
    expect(state, 'idle');
  });

  test('restore completion preserves active verification', () async {
    final first = restore();
    guard.onStoreEvent();
    state = 'verifying';
    store.complete();
    await first;
    expect(state, 'verifying');
  });

  test('late store failure cannot overwrite a verified result', () async {
    final first = restore();
    guard.onStoreEvent();
    state = 'verified';
    store.completeError(StateError('late failure'));
    await first;
    expect(state, 'verified');
  });

  test('failure releases the guard for a retry', () async {
    final first = restore();
    store.completeError(StateError('offline'));
    await first;
    expect(state, 'failed');
    store = Completer<void>()..complete();
    await restore();
    expect(calls, 2);
    expect(state, 'idle');
  });
}
