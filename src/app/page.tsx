import CheckIn from '@/components/CheckIn';
import Forecast from '@/components/Forecast';
import { AroundYou, BeforeYouGo, CareFlags, CycleStrip, WhatWorks } from '@/components/TodayCards';

export default function Today() {
  return (
    <>
      <Forecast />
      <div className="relative mx-auto -mt-14 max-w-[1120px] space-y-4 px-3 sm:space-y-5 sm:px-6">
        <CareFlags />
        <div className="grid items-start gap-4 sm:gap-5 lg:grid-cols-[1.15fr_1fr]">
          <div className="space-y-4 sm:space-y-5"><CheckIn /><CycleStrip /></div>
          <div className="space-y-4 sm:space-y-5"><WhatWorks /><BeforeYouGo /><AroundYou /></div>
        </div>
      </div>
    </>
  );
}
