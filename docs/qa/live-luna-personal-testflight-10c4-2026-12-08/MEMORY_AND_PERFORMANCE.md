# Performance and memory · PARTIAL

The isolated iOS 27.2 Release simulator provided 49 process RSS readings over 35.4 minutes. Sampled range was **126.3–581.1 MiB** with a median of **256.6 MiB**. The authenticated home screen measured 220.2 MiB. The populated closet measured 254.0 MiB, and the first confirmed chat send measured 273.6 MiB. Memory also fell between screens.

The app survived closet scrolling, native keyboard entry, navigation and an explicit force quit/relaunch. The sampled range does not prove absence of retained screens, listener leaks or jetsam. Automation startup and accessibility snapshot overhead are included in any navigation elapsed times. No device battery, thermal, Instruments leak or physical iPhone measurements are claimed.

The structured and general server calls took 9.521 s and 4.387 s respectively in individual samples. Both corrected Puma preview callables returned in 3.60 s without any new OpenAI receipt. These are observations, not percentile or production performance guarantees.

The photo-picker and onboarding/control runs are included in this sample. Framework resources and images can remain resident after navigation. These samples do not identify a leak cause.

Peak sampled RSS reached 581.1 MiB and the last sample after logout was 511.7 MiB. Use Instruments on the actual phone before setting a release memory limit.
