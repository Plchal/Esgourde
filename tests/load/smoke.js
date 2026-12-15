/**
 * smoke.js — Short load test: checks that the API holds a few dozen users.
 *
 * The real ramp-up scenarios (votes, WebSockets, audio streaming) go next to
 * this file, one script per scenario: make load t=<name>.
 */

import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export const options = {
	stages: [
		{ duration: '10s', target: 20 },
		{ duration: '20s', target: 50 },
		{ duration: '10s', target: 0 },
	],
	thresholds: {
		http_req_failed: ['rate<0.01'],
		http_req_duration: ['p(95)<200'],
	},
};

export default function () {
	const res = http.get(`${BASE_URL}/health`);
	check(res, { 'status is 200': (r) => r.status === 200 });
	sleep(1);
}
