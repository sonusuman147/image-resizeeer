import { useSyncExternalStore } from 'react'
import { getLocalHistory, subscribeLocalHistory } from '../utils/localHistory'

export function useLocalHistory() { return useSyncExternalStore(subscribeLocalHistory, getLocalHistory) }
