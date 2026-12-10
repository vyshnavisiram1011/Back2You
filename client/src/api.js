async function handleResponse(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchItemsState() {
  const res = await fetch("/api/items");
  return handleResponse(res);
}

export async function analyzeItemPreview(formData) {
  const res = await fetch("/api/analyze-preview", {
    method: "POST",
    body: formData,
  });
  return handleResponse(res);
}

export async function submitItemReport(formData) {
  const res = await fetch("/api/items", {
    method: "POST",
    body: formData,
  });
  return handleResponse(res);
}

export async function requestChallengeQuestions(matchId) {
  const res = await fetch(`/api/matches/${matchId}/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  return handleResponse(res);
}

export async function submitVerificationAnswers(matchId, answers) {
  const res = await fetch(`/api/matches/${matchId}/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answers }),
  });
  return handleResponse(res);
}

export async function confirmItemRecovery(itemId, otp) {
  const res = await fetch(`/api/items/${itemId}/recover`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ otp }),
  });
  return handleResponse(res);
}

export async function resetDemoStore() {
  const res = await fetch("/api/reset", {
    method: "POST",
  });
  return handleResponse(res);
}
