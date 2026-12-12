// Run callback at next local midnight (replaces node-schedule in the browser bundle).
export function scheduleAtMidnight(callback: () => void): ReturnType<typeof setTimeout> {
	const now=new Date();
	const next=new Date(now);
	next.setHours(24, 0, 0, 0);
	return setTimeout(()=>{ callback(); scheduleAtMidnight(callback); }, next.getTime()-now.getTime());
}
