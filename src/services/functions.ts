import { getFunctions, httpsCallable } from "firebase/functions";

const functions = getFunctions();

export async function serverSideGet<T>(url: string): Promise<{ data: T }> {
  const callable = httpsCallable<{ url: string }, T>(
    functions,
    "serverSideGet"
  );

  try {
    const res = await callable({ url });
    return { data: res.data };
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`serverSideGet: ${error.message}`);
    }
    throw new Error("serverSideGet: Unknown error occurred.");
  }
}

export async function serverSidePost<T>(
  url: string,
  body: unknown
): Promise<{ data: T }> {
  const callable = httpsCallable<{ url: string; body: unknown }, T>(
    functions,
    "serverSidePost"
  );

  try {
    const res = await callable({ url, body });
    return { data: res.data };
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`serverSidePost: ${error.message}`);
    }
    throw new Error("serverSidePost: Unknown error occurred.");
  }
}

export async function serverSideDelete<T>(url: string): Promise<{ data: T }> {
  const callable = httpsCallable<{ url: string }, T>(
    functions,
    "serverSideDelete"
  );

  try {
    const res = await callable({ url });
    return { data: res.data };
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`serverSideDelete: ${error.message}`);
    }
    throw new Error("serverSideDelete: Unknown error occurred.");
  }
}
