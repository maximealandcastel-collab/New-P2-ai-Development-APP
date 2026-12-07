// Executes the real service planner with failed-provider stubs and an approved-library fixture.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {createRequire}=require('node:module');
const runtime=createRequire(path.join(process.env.P2P_TEST_RUNTIME,'package.json'));
const ts=runtime('typescript');
const directory=path.resolve(__dirname,'../../artifacts/p2p-app-backend/src/modules/workoutGoal');
const cache={};
function load(name) {
 if(cache[name])return cache[name];
 let code=fs.readFileSync(path.join(directory,name+'.ts'),'utf8');
 if(name==='workoutProgram.service')code+='\nexport {buildFallbackSplits, buildFallbackProgram, callStructuredWorkoutAI, filterLibraryForPreferences, loadPlatformApprovedLibrary};';
 const module={exports:{}};
 const customRequire=id=>{
  if(id==='mongoose')return runtime('mongoose');
  if(id==='crypto')return require('node:crypto');
  if(['./workoutStyles','./workoutSplit','./workoutEquipment','./workoutLibraryData'].includes(id))return load(id.slice(2));
 if(id.endsWith('/ai.service'))return {callAI:async()=>{providerCalls++;throw Error('provider offline')},callOpenAIWorkoutPlan:async()=>{providerCalls++;throw Error('provider offline')},summarizeAIProviderFailure:()=> 'provider offline',WORKOUT_PROVIDER_TIMEOUTS_MS:{splits:{claude:1,openai:1},program:{claude:1,openai:1}}};
  if(id.endsWith('/providerFallback'))return {runWithProviderBackup:async({primary,backup})=>{try{return await primary(new AbortController().signal)}catch{return backup(new AbortController().signal)}}};
  return {};
 };
 const js=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 vm.runInThisContext('(function(require,module,exports){'+js+'\n})')(customRequire,module,module.exports);
 cache[name]=module.exports;return module.exports;
}
let providerCalls=0;
const service=load('workoutProgram.service');
const preferences={goal:['general_fitness'],focusArea:['full_body'],workout_environment:['home'],equipment_availablity:['bodyweight_only'],workout_intensity:['moderate'],duration:30,daysPerWeek:4,trainingStyles:['boxing','yoga'],cardioPreference:'none'};
const library=['Shadowboxing','Boxing footwork','Yoga warrior pose','Downward dog'].map((name,i)=>({_id:(i+1).toString().padStart(24,'0'),blockId:'123456789012345678901234',blockName:'Approved practice',name,sets:2,reps:'30 seconds',restTime:'30s',equipment:'bodyweight',steps:[{order:1,instruction:'Follow the saved trainer demonstration.'}]}));
test('both providers offline still produces full style-matched weekly program with saved prescriptions',async()=>{
 process.env.WORKOUT_GENERATION_MODE='ai';
 const run=async(stage,fallback)=>service.callStructuredWorkoutAI({workoutId:'test',stage,systemPrompt:'',userMessage:'',maxTokens:100,validate:()=>{throw Error('unexpected provider success')},fallback});
 const splits=await run('splits',()=>service.buildFallbackSplits(preferences));
 assert.equal(splits.provider,'library');assert.equal(splits.value.length,3);
 const eligible=service.filterLibraryForPreferences(library,preferences);
 for(const split of splits.value){
  const result=await run('program',()=>service.buildFallbackProgram(preferences,split,eligible));
  assert.equal(result.provider,'library');assert.equal(result.value.workouts.length,4);
  for(const day of result.value.workouts){assert.ok(day.exercises.length>=2);assert.ok(day.warmUp.length);assert.ok(day.coolDown.length);for(const exercise of day.exercises){assert.equal(exercise.reps,'30 seconds');assert.ok(exercise.sets>=1 && exercise.sets<=4);assert.ok(exercise.steps.length);}}
  assert.equal(result.value.cardio.frequency,'None');
 }
});
test('style planner refuses missing prescriptions, unavailable equipment and injuries',()=>{
 const split=service.buildFallbackSplits(preferences)[0];
 assert.throws(()=>service.buildFallbackProgram(preferences,split,library.map(e=>({...e,steps:[]}))));
 assert.throws(()=>service.filterLibraryForPreferences(library.map(e=>({...e,equipment:'barbell'})),preferences));
 assert.throws(()=>service.buildFallbackProgram({...preferences,injuries:['knee injury']},split,library));
});
test('every selected discipline fits into 2–6 days without being dropped',()=>{
 const {buildStyleSchedules,requireStyleCoverage}=load('workoutStyles');
 const styles=['boxing','yoga','pilates','mobility','cardio','calisthenics'];
 for(let days=2;days<=6;days++)for(const split of buildStyleSchedules(styles,days)){
  assert.equal(split.schedule.length,days);
  assert.doesNotThrow(()=>requireStyleCoverage(split.schedule.map(name=>({name})),styles));
 }
});

test('default library mode generates real bundled workouts without calling either provider',async()=>{
 delete process.env.WORKOUT_GENERATION_MODE;
 const initialCalls=providerCalls;
 const library=service.loadPlatformApprovedLibrary();
  assert.ok(library.length>=50);
  for(const name of ['Bodyweight Squat','Standard Push-up','Cable Seated Row','Doorway Chest Stretch'])
    assert.ok(library.some(exercise=>exercise.name===name));
 for(const style of ['boxing','wrestling','yoga','pilates','cardio','hiit','mobility','calisthenics','functional_training','sports_performance','weight_lifting']){
  const p={...preferences,trainingStyles:[style],equipment_availablity:style==='weight_lifting'?['dumbbells']:['bodyweight_only']};
  const eligible=service.filterLibraryForPreferences(library,p);
  const splits=service.buildFallbackSplits(p);
  const result=await service.callStructuredWorkoutAI({workoutId:'library-test',stage:'program',systemPrompt:'',userMessage:'',maxTokens:100,validate:()=>{throw Error('must not invoke AI')},fallback:()=>service.buildFallbackProgram(p,splits[0],eligible)});
  assert.equal(result.provider,'library');assert.equal(result.value.workouts.length,p.daysPerWeek);
  for(const day of result.value.workouts){assert.ok(day.estimatedDurationMinutes<=p.duration);assert.ok(day.exercises.length>=2);for(const e of day.exercises){assert.ok(e.steps.length);assert.ok(e.exerciseId);}}
 }
 assert.equal(providerCalls,initialCalls);
});
test('bundled generic no-equipment splits generate all days',()=>{
 const p={...preferences,trainingStyles:[],daysPerWeek:3};
 const library=service.filterLibraryForPreferences(service.loadPlatformApprovedLibrary(),p);
 for(const split of service.buildFallbackSplits(p))assert.equal(service.buildFallbackProgram(p,split,library).workouts.length,3);
});
