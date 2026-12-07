import { Bell, CalendarDays, ChevronRight, CircleUserRound, Dumbbell, MapPin, MoreHorizontal, Play, Plus, Sparkles, UserRound, UsersRound } from "lucide-react";

const gyms = [
  { name: "StrongFit Downtown", distance: "0.8 km away", image: "/p2p-portal/images/gym-preview/strength.jpeg" },
  { name: "Iron Pulse Gym", distance: "1.2 km away", image: "/p2p-portal/images/gym-preview/iron-pulse.jpeg" },
  { name: "Core Strength Hub", distance: "2.0 km away", image: "/p2p-portal/images/gym-preview/energy.jpeg" },
];

const days = [
  ["Mon", "20"],
  ["Tue", "21"],
  ["Wed", "22"],
  ["Thu", "23"],
  ["Fri", "24"],
  ["Sat", "25"],
];

export default function AppHomePreview() {
  return (
    <main className="min-h-screen bg-[#f2f2f2] p-0 text-[#151515]">
      <div className="mx-auto min-h-screen w-full max-w-[430px] overflow-hidden bg-[#f2f2f2] shadow-2xl">
        <div className="px-5 pb-28 pt-8">
          <header className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <CircleUserRound className="h-14 w-14 text-[#a3a3a3]" strokeWidth={1.2} />
              <div>
                <h1 className="text-[20px] font-semibold tracking-tight">Hi Mellisa!</h1>
                <p className="mt-0.5 text-[14px] text-[#777]">Let&apos;s Manage your users</p>
              </div>
            </div>
            <button className="flex h-14 w-14 items-center justify-center rounded-full bg-white shadow-sm">
              <Bell className="h-6 w-6 fill-black" />
            </button>
          </header>

          <h2 className="mt-5 text-[24px] font-bold tracking-tight">Daily workout progress</h2>
          <div className="mt-4 flex gap-2 overflow-hidden">
            {days.map(([day, date]) => (
              <div key={day} className="flex min-w-[64px] flex-col items-center rounded-xl bg-white px-2 py-3 shadow-sm">
                <span className="text-[15px] text-[#777]">{day}</span>
                <span className="mt-2 flex h-9 w-9 items-center justify-center rounded-full bg-[#f2f2f2] text-[18px]">{date}</span>
              </div>
            ))}
          </div>

          <section className="relative mt-4 h-[148px] overflow-hidden rounded-[22px] bg-[#707a98]">
            <div className="relative z-10 max-w-[245px] px-5 pt-5">
              <p className="text-[17px] font-semibold leading-6 text-white">Leverage power of ai to find workout that fits your needs</p>
              <button className="mt-4 flex h-10 w-[230px] items-center justify-center rounded-full bg-white text-[16px] font-semibold shadow-sm">Set your goal</button>
            </div>
            <div className="absolute inset-y-0 right-0 w-[58%] bg-[url('/p2p-portal/images/hero-trainer.jpeg')] bg-cover bg-center opacity-90" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#707a98] via-[#707a98]/65 to-transparent" />
          </section>

          <section className="mt-5 rounded-[25px] bg-white px-5 py-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-[19px] font-semibold">Gyms</h2>
              <button className="flex items-center gap-1 text-[17px] font-medium text-[#ee7925]">Near Gym <ChevronRight className="h-4 w-4" /></button>
            </div>
            <div className="mt-4 flex gap-3 overflow-hidden">
              {gyms.map((gym) => (
                <article key={gym.name} className="min-w-[137px] overflow-hidden rounded-2xl border border-[#e5e5e5] bg-white">
                  <img src={gym.image} alt={gym.name} className="h-[78px] w-full object-cover" />
                  <div className="px-2.5 pb-2.5 pt-2">
                    <p className="truncate text-[15px] font-medium">{gym.name}</p>
                    <p className="mt-1 flex items-center gap-1 whitespace-nowrap text-[12px] text-[#555]"><MapPin className="h-3 w-3" />{gym.distance}</p>
                    <span className="mt-2 inline-flex rounded-full bg-[#cfcfcf] px-3 py-1 text-[10px] text-white">Disable</span>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="mt-5 rounded-[25px] bg-white px-5 py-5 shadow-sm">
            <h2 className="text-[20px] font-semibold">Today&apos;s overview</h2>
            <div className="flex h-[145px] flex-col items-center justify-center text-center text-[#8a8a8a]">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#ededed]"><Dumbbell className="h-7 w-7" /></div>
              <p className="mt-3 text-[17px]">Not enough data to view</p>
            </div>
          </section>
        </div>

        <nav className="fixed bottom-0 left-1/2 z-20 flex h-[78px] w-full max-w-[430px] -translate-x-1/2 items-end justify-around bg-white/90 px-4 pb-3 shadow-[0_-5px_18px_rgba(0,0,0,0.08)] backdrop-blur">
          <button className="flex flex-col items-center gap-1 text-[12px] font-semibold"><Dumbbell className="h-6 w-6" />Home</button>
          <button className="flex flex-col items-center gap-1 text-[12px] text-[#888]"><CalendarDays className="h-6 w-6" />History</button>
          <button className="mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-[#ff7414] text-white shadow-lg"><Plus className="h-8 w-8" /></button>
          <button className="flex flex-col items-center gap-1 text-[12px] text-[#888]"><UsersRound className="h-6 w-6" />Contents</button>
          <button className="flex flex-col items-center gap-1 text-[12px] text-[#888]"><UserRound className="h-6 w-6" />Trainer</button>
        </nav>
      </div>
    </main>
  );
}