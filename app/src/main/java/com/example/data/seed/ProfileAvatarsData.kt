package com.example.data.seed

import com.example.data.model.ProfileAvatarGroup
import com.example.data.model.ProfileAvatarOption

object ProfileAvatarsData {
    val CLASSIC_AVATARS: List<ProfileAvatarOption> = listOf(
        ProfileAvatarOption("cl_furry_red", "Clássico Vermelho", "Clássicos REFLIX", "/assets/aistudio/avatar-furry-red_42a0c3b1.png", 0xFFEF4444),
        ProfileAvatarOption("cl_furry_orange", "Clássico Laranja", "Clássicos REFLIX", "/assets/aistudio/avatar-furry-orange_aae0352a.png", 0xFFF59E0B),
        ProfileAvatarOption("cl_furry_gray", "Clássico Prata", "Clássicos REFLIX", "/assets/aistudio/avatar-furry-gray_3eaa2a2f.png", 0xFFCBD5E1),
        ProfileAvatarOption("cl_furry_cyan", "Clássico Turquesa", "Clássicos REFLIX", "/assets/aistudio/avatar-furry-cyan_ce041ef3.png", 0xFF22D3EE),
        ProfileAvatarOption("cl_chicken", "Frango Mascote", "Clássicos REFLIX", "/assets/aistudio/avatar-chicken_1cd6fb4e.png", 0xFFFB923C),
        ProfileAvatarOption("cl_pink", "Clássico Rosa", "Clássicos REFLIX", "/assets/aistudio/avatar-pink_2c8c22b0.png", 0xFFF472B6),
        ProfileAvatarOption("cl_redbird", "Pássaro Carmesim", "Clássicos REFLIX", "/assets/aistudio/avatar-redbird_670afeed.png", 0xFFF87171),
        ProfileAvatarOption("cl_penguin", "Pinguim Polar", "Clássicos REFLIX", "/assets/aistudio/avatar-penguin_d7b0ed24.png", 0xFF60A5FA),
        ProfileAvatarOption("cl_shades", "Óculos Retrô", "Clássicos REFLIX", "/assets/aistudio/avatar-shades_27786fe9.png", 0xFF818CF8),
        ProfileAvatarOption("cl_masked", "Super Herói", "Clássicos REFLIX", "/assets/aistudio/avatar-masked_864c4d38.png", 0xFF34D399)
    )

    val FRANCHISE_AVATAR_GROUPS: List<ProfileAvatarGroup> = listOf(
        ProfileAvatarGroup(
            id = "stranger-things",
            title = "Stranger Things",
            avatars = listOf(
                ProfileAvatarOption("st_eleven", "Eleven", "Stranger Things", "/assets/aistudio/avatar-st-eleven_d907366d.png", 0xFFEF4444),
                ProfileAvatarOption("st_mike", "Mike Wheeler", "Stranger Things", "/assets/aistudio/avatar-st-eddie_137ba0f2.png", 0xFFEF4444),
                ProfileAvatarOption("st_will", "Will Byers", "Stranger Things", "/assets/aistudio/avatar-st-will_e5c7cd23.png", 0xFFEF4444),
                ProfileAvatarOption("st_dustin", "Dustin Henderson", "Stranger Things", "/assets/aistudio/avatar-st-dustin_c5a12fff.png", 0xFFEF4444),
                ProfileAvatarOption("st_lucas", "Lucas Sinclair", "Stranger Things", "/assets/aistudio/avatar-st-lucas_fff69729.png", 0xFFEF4444),
                ProfileAvatarOption("st_max", "Max Mayfield", "Stranger Things", "/assets/aistudio/avatar-st-max_10582430.png", 0xFFEF4444),
                ProfileAvatarOption("st_steve", "Steve Harrington", "Stranger Things", "/assets/aistudio/avatar-st-steve_045963ab.png", 0xFFEF4444),
                ProfileAvatarOption("st_nancy", "Nancy Wheeler", "Stranger Things", "/assets/aistudio/avatar-st-nancy_e8b37369.png", 0xFFEF4444),
                ProfileAvatarOption("st_jonathan", "Jonathan Byers", "Stranger Things", "/assets/aistudio/avatar-st-mike_6085c232.png", 0xFFEF4444),
                ProfileAvatarOption("st_robin", "Robin Buckley", "Stranger Things", "/assets/aistudio/avatar-st-robin_0e5ad434.png", 0xFFEF4444),
                ProfileAvatarOption("st_hopper", "Jim Hopper", "Stranger Things", "/assets/aistudio/avatar-st-hopper_9667bd08.png", 0xFFEF4444),
                ProfileAvatarOption("st_joyce", "Joyce Byers", "Stranger Things", "/assets/aistudio/avatar-st-joyce_cf8bf177.png", 0xFFEF4444),
                ProfileAvatarOption("st_erica", "Erica Sinclair", "Stranger Things", "/assets/aistudio/avatar-st-erica_6b6bf040.png", 0xFFEF4444),
                ProfileAvatarOption("st_derek", "Derek Turnbow", "Stranger Things", "/assets/aistudio/avatar-st-derek_46335c54.png", 0xFFEF4444),
                ProfileAvatarOption("st_kay", "Dra. Kay", "Stranger Things", "/assets/aistudio/avatar-st-rollins_977a9e51.png", 0xFFEF4444),
                ProfileAvatarOption("st_vecna", "Vecna", "Stranger Things", "/assets/aistudio/avatar-st-vecna_11c455a1.png", 0xFFEF4444),
                ProfileAvatarOption("st_demogorgon", "Demogorgon", "Stranger Things", "/assets/aistudio/avatar-st-demogorgon_49fb17ab.png", 0xFFEF4444)
            )
        ),
        ProfileAvatarGroup(
            id = "dune",
            title = "Duna",
            avatars = listOf(
                ProfileAvatarOption("dune_paul", "Paul Atreides", "Duna", "/assets/aistudio/avatar-dune-paul_232beb7d.png", 0xFFF59E0B),
                ProfileAvatarOption("dune_jessica", "Lady Jessica", "Duna", "/assets/aistudio/avatar-dune-jessica_c3aadfca.png", 0xFFF59E0B),
                ProfileAvatarOption("dune_feyd", "Feyd-Rautha", "Duna", "/assets/aistudio/avatar-dune-feyd_0132ace4.png", 0xFFA1A1AA),
                ProfileAvatarOption("dune_baron", "Barão Harkonnen", "Duna", "/assets/aistudio/avatar-dune-baron_51fd7242.png", 0xFFA1A1AA),
                ProfileAvatarOption("dune_irulan", "Princesa Irulan", "Duna", "/assets/aistudio/avatar-dune-irulan_514843e1.png", 0xFFFBBF24),
                ProfileAvatarOption("dune_alia", "Alia Atreides", "Duna", "/assets/aistudio/avatar-dune-alia_38cb7952.png", 0xFFF59E0B),
                ProfileAvatarOption("dune_stilgar", "Stilgar", "Duna", "/assets/aistudio/avatar-dune-stilgar_38cc8644.png", 0xFFF59E0B),
                ProfileAvatarOption("dune_gurney", "Gurney Halleck", "Duna", "/assets/aistudio/avatar-dune-gurney_0ff175e0.png", 0xFFF59E0B)
            )
        ),
        ProfileAvatarGroup(
            id = "house-of-the-dragon",
            title = "A Casa do Dragão",
            avatars = listOf(
                ProfileAvatarOption("hotd_rhaenyra", "Rhaenyra Targaryen", "A Casa do Dragão", "/assets/aistudio/avatar-hotd-aemond_f49ebe46.png", 0xFFDC2626),
                ProfileAvatarOption("hotd_aegon", "Aegon II Targaryen", "A Casa do Dragão", "/assets/aistudio/avatar-hotd-daemon_c67aa753.png", 0xFF22C55E),
                ProfileAvatarOption("hotd_aemond", "Aemond Targaryen", "A Casa do Dragão", "/assets/aistudio/avatar-hotd-aegon_1c75c0aa.png", 0xFF22C55E),
                ProfileAvatarOption("hotd_alicent", "Alicent Hightower", "A Casa do Dragão", "/assets/aistudio/avatar-hotd-alicent_d0e7d222.png", 0xFF22C55E),
                ProfileAvatarOption("hotd_helaena", "Helaena Targaryen", "A Casa do Dragão", "/assets/aistudio/avatar-hotd-helaena_9e362fa9.png", 0xFF22C55E),
                ProfileAvatarOption("hotd_jacaerys", "Jacaerys Velaryon", "A Casa do Dragão", "/assets/aistudio/avatar-hotd-aemond2_2dd5529f.png", 0xFFDC2626),
                ProfileAvatarOption("hotd_corlys", "Corlys Velaryon", "A Casa do Dragão", "/assets/aistudio/avatar-hotd-corlys_bca481df.png", 0xFF60A5FA),
                ProfileAvatarOption("hotd_baela", "Baela Targaryen", "A Casa do Dragão", "/assets/aistudio/avatar-hotd-baela_de18e38f.png", 0xFFDC2626),
                ProfileAvatarOption("hotd_rhaena", "Rhaena Targaryen", "A Casa do Dragão", "/assets/aistudio/avatar-hotd-rhaenys_c3876063.png", 0xFFDC2626),
                ProfileAvatarOption("hotd_criston", "Criston Cole", "A Casa do Dragão", "/assets/aistudio/avatar-hotd-hugh_8b397b5a.png", 0xFF22C55E)
            )
        ),
        ProfileAvatarGroup(
            id = "game-of-thrones",
            title = "Game of Thrones",
            avatars = listOf(
                ProfileAvatarOption("got_jon", "Jon Snow", "Game of Thrones", "/assets/aistudio/avatar-got-jon_3aa49989.png", 0xFF94A3B8),
                ProfileAvatarOption("got_daenerys", "Daenerys Targaryen", "Game of Thrones", "/assets/aistudio/avatar-got-daenerys_20af2dab.png", 0xFFEF4444),
                ProfileAvatarOption("got_tyrion", "Tyrion Lannister", "Game of Thrones", "/assets/aistudio/avatar-got-tyrion_bedc25d0.png", 0xFFF59E0B),
                ProfileAvatarOption("got_cersei", "Cersei Lannister", "Game of Thrones", "/assets/aistudio/avatar-got-cersei_c823f8ca.png", 0xFFF59E0B),
                ProfileAvatarOption("got_jaime", "Jaime Lannister", "Game of Thrones", "/assets/aistudio/avatar-got-jaime_ad004a1d.png", 0xFFF59E0B),
                ProfileAvatarOption("got_sansa", "Sansa Stark", "Game of Thrones", "/assets/aistudio/avatar-got-sansa_9bc2f250.png", 0xFF94A3B8),
                ProfileAvatarOption("got_bran", "Bran Stark", "Game of Thrones", "/assets/aistudio/avatar-got-bran_659a4ee4.png", 0xFF94A3B8),
                ProfileAvatarOption("got_robb", "Robb Stark", "Game of Thrones", "/assets/aistudio/avatar-got-rob_30eab321.png", 0xFF94A3B8),
                ProfileAvatarOption("got_brienne", "Brienne de Tarth", "Game of Thrones", "/assets/aistudio/avatar-got-brienne_3562b1af.png", 0xFF60A5FA),
                ProfileAvatarOption("got_nightking", "Rei da Noite", "Game of Thrones", "/assets/aistudio/avatar-got-nightking_ce400e79.png", 0xFF38BDF8)
            )
        ),
        ProfileAvatarGroup(
            id = "the-last-of-us",
            title = "The Last of Us",
            avatars = listOf(
                ProfileAvatarOption("tlou_ellie", "Ellie", "The Last of Us", "/assets/aistudio/avatar-tlou-ellie_5e7f4ea6.png", 0xFF4ADE80),
                ProfileAvatarOption("tlou_abby", "Abby", "The Last of Us", "/assets/aistudio/avatar-tlou-abby_ca2b914a.png", 0xFF4ADE80),
                ProfileAvatarOption("tlou_dina", "Dina", "The Last of Us", "/assets/aistudio/avatar-tlou-dina_cfd32858.png", 0xFF4ADE80),
                ProfileAvatarOption("tlou_tommy", "Tommy", "The Last of Us", "/assets/aistudio/avatar-tlou-tommy_4213a1cd.png", 0xFF4ADE80),
                ProfileAvatarOption("tlou_jesse", "Jesse", "The Last of Us", "/assets/aistudio/avatar-tlou-jesse_1935c35c.png", 0xFF4ADE80),
                ProfileAvatarOption("tlou_isaac", "Isaac Dixon", "The Last of Us", "/assets/aistudio/avatar-tlou-isaac_a2a5e0b7.png", 0xFF4ADE80),
                ProfileAvatarOption("tlou_marlene", "Marlene", "The Last of Us", "/assets/aistudio/avatar-tlou-marlene_2dad3301.png", 0xFF4ADE80),
                ProfileAvatarOption("tlou_elise", "Elise Park", "The Last of Us", "/assets/aistudio/avatar-tlou-kathleen_40cf76a7.png", 0xFF4ADE80),
                ProfileAvatarOption("tlou_craig", "Craig Mazin", "The Last of Us", "/assets/aistudio/avatar-tlou-bill_e004cf30.png", 0xFF4ADE80)
            )
        ),
        ProfileAvatarGroup(
            id = "harry-potter",
            title = "Harry Potter",
            avatars = listOf(
                ProfileAvatarOption("hp_harry", "Harry Potter", "Harry Potter", "/assets/aistudio/avatar-hp-harry_9d8b3f92.png", 0xFFF59E0B),
                ProfileAvatarOption("hp_hermione", "Hermione Granger", "Harry Potter", "/assets/aistudio/avatar-hp-hermione_07adf878.png", 0xFFF59E0B),
                ProfileAvatarOption("hp_ron", "Ron Weasley", "Harry Potter", "/assets/aistudio/avatar-hp-ron_9da7c883.png", 0xFFF59E0B),
                ProfileAvatarOption("hp_dumbledore", "Albus Dumbledore", "Harry Potter", "/assets/aistudio/avatar-hp-dumbledore_5a1ba713.png", 0xFFA5B4FC),
                ProfileAvatarOption("hp_snape", "Severus Snape", "Harry Potter", "/assets/aistudio/avatar-hp-snape_36d520f4.png", 0xFF34D399),
                ProfileAvatarOption("hp_voldemort", "Lord Voldemort", "Harry Potter", "/assets/aistudio/avatar-hp-voldemort_97e383b6.png", 0xFF34D399),
                ProfileAvatarOption("hp_draco", "Draco Malfoy", "Harry Potter", "/assets/aistudio/avatar-hp-draco_3d8b60bb.png", 0xFF34D399),
                ProfileAvatarOption("hp_hagrid", "Hagrid", "Harry Potter", "/assets/aistudio/avatar-hp-hagrid_6714420d.png", 0xFFFBBF24),
                ProfileAvatarOption("hp_mcgonagall", "Minerva McGonagall", "Harry Potter", "/assets/aistudio/avatar-hp-mcgonagall_199964e1.png", 0xFF4ADE80),
                ProfileAvatarOption("hp_luna", "Luna Lovegood", "Harry Potter", "/assets/aistudio/avatar-hp-luna_f66fdea2.png", 0xFF60A5FA),
                ProfileAvatarOption("hp_sorting_hat", "Chapéu Seletor", "Harry Potter", "/assets/aistudio/avatar-hp-sorting-hat_6d007aab.png", 0xFFD97706),
                ProfileAvatarOption("hp_dementor", "Dementador", "Harry Potter", "/assets/aistudio/avatar-hp-dementor_6ac96c57.png", 0xFF64748B),
                ProfileAvatarOption("hp_hedwig", "Edwiges", "Harry Potter", "/assets/aistudio/avatar-hp-hedwig_20062c82.png", 0xFFE2E8F0),
                ProfileAvatarOption("hp_fawkes", "Fawkes", "Harry Potter", "/assets/aistudio/avatar-hp-fawkes_819cfdde.png", 0xFFFB923C),
                ProfileAvatarOption("hp_gryffindor", "Grifinória", "Harry Potter", "/assets/aistudio/avatar-hp-gryffindor_1a37df9a.png", 0xFFF59E0B),
                ProfileAvatarOption("hp_slytherin", "Sonserina", "Harry Potter", "/assets/aistudio/avatar-hp-slytherin_3633f973.png", 0xFF34D399),
                ProfileAvatarOption("hp_ravenclaw", "Corvinal", "Harry Potter", "/assets/aistudio/avatar-hp-ravenclaw_111b1cf8.png", 0xFF60A5FA),
                ProfileAvatarOption("hp_hufflepuff", "Lufa-Lufa", "Harry Potter", "/assets/aistudio/avatar-hp-hufflepuff_207aba13.png", 0xFFFACC15)
            )
        ),
        ProfileAvatarGroup(
            id = "peaky-blinders",
            title = "Peaky Blinders",
            avatars = listOf(
                ProfileAvatarOption("peaky_tommy", "Tommy Shelby", "Peaky Blinders", "/assets/aistudio/avatar-peaky-tommy_56db6db4.png", 0xFFA1A1AA),
                ProfileAvatarOption("peaky_arthur", "Arthur Shelby", "Peaky Blinders", "/assets/aistudio/avatar-peaky-arthur_96ae6cc8.png", 0xFFA1A1AA),
                ProfileAvatarOption("peaky_ada", "Ada Shelby", "Peaky Blinders", "/assets/aistudio/avatar-peaky-ada_a1a2facf.png", 0xFFA1A1AA),
                ProfileAvatarOption("peaky_michael", "Michael Gray", "Peaky Blinders", "/assets/aistudio/avatar-peaky-michael_693c87cd.png", 0xFFA1A1AA),
                ProfileAvatarOption("peaky_grace", "Grace Shelby", "Peaky Blinders", "/assets/aistudio/avatar-peaky-grace_dea7f3d2.png", 0xFFA1A1AA),
                ProfileAvatarOption("peaky_campbell", "Chester Campbell", "Peaky Blinders", "/assets/aistudio/avatar-peaky-churchill_6ccbe080.png", 0xFFA1A1AA)
            )
        ),
        ProfileAvatarGroup(
            id = "the-sopranos",
            title = "Família Soprano",
            avatars = listOf(
                ProfileAvatarOption("soprano_tony", "Tony Soprano", "Família Soprano", "/assets/aistudio/avatar-soprano-tony_75300ed0.png", 0xFFF59E0B),
                ProfileAvatarOption("soprano_carmela", "Carmela Soprano", "Família Soprano", "/assets/aistudio/avatar-soprano-carmela_a1ed2111.png", 0xFFF59E0B),
                ProfileAvatarOption("soprano_christopher", "Christopher Moltisanti", "Família Soprano", "/assets/aistudio/avatar-soprano-christopher_8b3797bc.png", 0xFFF59E0B),
                ProfileAvatarOption("soprano_paulie", "Paulie Gualtieri", "Família Soprano", "/assets/aistudio/avatar-soprano-paulie_919aad89.png", 0xFFF59E0B),
                ProfileAvatarOption("soprano_silvio", "Silvio Dante", "Família Soprano", "/assets/aistudio/avatar-soprano-silvio_66af6197.png", 0xFFF59E0B),
                ProfileAvatarOption("soprano_pussy", "Big Pussy Bonpensiero", "Família Soprano", "/assets/aistudio/avatar-soprano-pussy_af390eb3.png", 0xFFF59E0B),
                ProfileAvatarOption("soprano_melfi", "Dra. Jennifer Melfi", "Família Soprano", "/assets/aistudio/avatar-soprano-melfi_49ac23b6.png", 0xFFF59E0B)
            )
        )
    )

    val ALL_AVATARS: List<ProfileAvatarOption> = CLASSIC_AVATARS + FRANCHISE_AVATAR_GROUPS.flatMap { it.avatars }
    const val DEFAULT_AVATAR_ID = "cl_furry_red"

    fun getAvatarOption(avatarId: String): ProfileAvatarOption =
        ALL_AVATARS.firstOrNull { it.id == avatarId } ?: ALL_AVATARS.first()
}
