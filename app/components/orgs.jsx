import Link from "next/link";
import Image from "next/image";
import { getUserOrganizations, getOptionalValue } from "../data";

export const ProfileOrganizations = async ({ username }) => {

	const organizations = await getOptionalValue(() => getUserOrganizations(username), [], "organizations");

	return (
		<p>I'm building stuff{
			organizations.length > 0 ? <>
				{" "}at{" "}
				<span className="mt-3 overflow-hidden">
					{organizations.map((org, i, a) =>
						<span key={org.login}>
							{i > 0 && i < a.length - 1 && ', '}
							{i > 0 && i === a.length - 1 && ' and '}
							<Link
								target="_blank"
								href={`https://github.com/${org.login}`}
								className="underline duration-500 hover:text-zinc-300"
							>
								{org.login}
								<Image className="ms-1 inline-block rounded-md" src={org.avatar_url} alt="" title={org.description} width={24} height={24} />
							</Link>
						</span>
					)}
				</span>
			</> : '.'
		}
		</p>
	);
};
