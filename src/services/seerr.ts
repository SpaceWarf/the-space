import { getFunctions, httpsCallable } from "firebase/functions";
import type { MediaIdentity, RequestMediaResult, DeleteMediaRequest, DeleteMediaResult } from "../state/seerr";
export class SeerrService {
  static async requestMedia(identity: MediaIdentity): Promise<RequestMediaResult> {
    return (await httpsCallable<MediaIdentity, RequestMediaResult>(getFunctions(), "requestMedia")(identity)).data;
  }
  static async deleteMedia(input: DeleteMediaRequest): Promise<DeleteMediaResult> {
    return (await httpsCallable<DeleteMediaRequest, DeleteMediaResult>(getFunctions(), "deleteSeerrMedia")(input)).data;
  }
}
