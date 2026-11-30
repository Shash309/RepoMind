import { useAuth } from '@clerk/nextjs';

export const useAuthFetch = () => {
  const { getToken } = useAuth();
  
  const authFetch = async (url: string, options: RequestInit = {}) => {
    const token = await getToken();
    
    return fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
        'Authorization': `Bearer ${token}`,
      },
    });
  };

  const safeFetch = async (url: string, options: RequestInit = {}) => {
    const response = await authFetch(url, options);
    const text = await response.text();
    
    try {
      const data = JSON.parse(text);
      if (!response.ok) {
        if (data.title || data.message || data.error) {
          throw new Error(text);
        }
        throw new Error(data.error || `Request failed: ${response.status}`);
      }
      return data;
    } catch (parseError) {
      if (parseError instanceof Error && (parseError.message.includes('{"') || parseError.message.startsWith('{'))) {
        throw parseError;
      }
      if (!response.ok) {
        console.error('Non-JSON response:', text.slice(0, 200));
        throw new Error(
          `Server error (${response.status}): ` +
          text.slice(0, 100)
        );
      }
      // If it is status ok, but not json (e.g. text/plain file content)
      return text;
    }
  };
  
  return { authFetch, safeFetch };
};
