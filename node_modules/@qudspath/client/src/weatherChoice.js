export function chooseWeatherTime(builderData, suggestion = null) {
  if (!suggestion) return { ...builderData };
  return { ...builderData, selectedDate: suggestion.date, startTime: suggestion.startTime };
}
